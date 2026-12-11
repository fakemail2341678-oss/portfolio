import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { LOCALE_HEADER } from "@/lib/i18n/locale-header";
import { csrfMiddleware } from "@/middleware/csrf";
import { errorNormalizationMiddleware } from "@/middleware/errors";
import { localeFunctionMiddleware } from "@/middleware/locale";
import { requestLoggingMiddleware } from "@/middleware/logging";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { serverEnv } from "@/server/env";

/**
 * The global guards from src/start.ts, exercised through their own server/client
 * steps (the Start runtime that chains them isn't available under Vitest).
 */
type Step = (ctx: Record<string, unknown>) => unknown;
const stepOf = (middleware: unknown, side: "server" | "client") =>
	(middleware as { options: Record<string, Step> }).options[side] as Step;

afterEach(() => {
	overwriteGetLocale(() => "en");
});

describe("CSRF (server functions only)", () => {
	const run = async (headers: Record<string, string>, handlerType: "serverFn" | "router" = "serverFn") => {
		const next = vi.fn(async () => "passed");
		const request = new Request("https://app.example.com/_serverFn/abc", { method: "POST", headers });
		const result = await stepOf(csrfMiddleware, "server")({ request, handlerType, next });
		return { next, result };
	};

	it("lets same-origin calls through (Sec-Fetch-Site, else Origin, else Referer)", async () => {
		expect((await run({ "sec-fetch-site": "same-origin" })).result).toBe("passed");
		expect((await run({ origin: "https://app.example.com" })).result).toBe("passed");
		expect((await run({ referer: "https://app.example.com/admin/test-crud" })).result).toBe("passed");
	});

	it("rejects cross-site calls with 403 without running the function", async () => {
		const crossSite: Array<Record<string, string>> = [
			{ "sec-fetch-site": "cross-site" },
			{ origin: "https://evil.example" },
			{ referer: "https://app.example.com.evil.example/" },
		];
		for (const headers of crossSite) {
			const { next, result } = await run(headers);
			expect(next).not.toHaveBeenCalled();
			expect(result).toBeInstanceOf(Response);
			expect((result as Response).status).toBe(403);
		}
	});

	it("doesn't interfere with page requests", async () => {
		expect((await run({ "sec-fetch-site": "cross-site" }, "router")).result).toBe("passed");
	});
});

describe("request logging", () => {
	const call = async (outcome: () => Promise<unknown>) => {
		const info = vi.spyOn(console, "info").mockImplementation(() => {});
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const next = vi.fn(async (options: { context: { requestId: string } }) => {
			expect(options.context.requestId).toMatch(/^[0-9a-f-]{36}$/);
			return outcome();
		});
		const result = await Promise.resolve(
			stepOf(requestLoggingMiddleware, "server")({ next, serverFnMeta: { name: "listTestCrud" }, method: "GET" }),
		).catch((caught: unknown) => caught);
		const lines = [...info.mock.calls, ...warn.mock.calls, ...error.mock.calls].map(([line]) =>
			JSON.parse(String(line)),
		);
		return { result, lines, info, warn, error };
	};

	it("logs one info line with name, method, duration and request id on success", async () => {
		const { result, lines, info } = await call(async () => "ok");
		expect(result).toBe("ok");
		expect(info).toHaveBeenCalledOnce();
		expect(lines[0]).toMatchObject({
			level: "info",
			msg: "server-fn",
			fn: "listTestCrud",
			method: "GET",
			outcome: "ok",
		});
		expect(typeof lines[0].ms).toBe("number");
	});

	it("logs expected failures (4xx AppErrors) as warnings and rethrows", async () => {
		const { result, lines, warn } = await call(async () => {
			throw new AppError("FORBIDDEN");
		});
		expect(result).toBeInstanceOf(AppError);
		expect(warn).toHaveBeenCalledOnce();
		expect(lines[0]).toMatchObject({ level: "warn", outcome: "FORBIDDEN" });
	});

	it("logs unexpected failures as errors", async () => {
		const { lines, error } = await call(async () => {
			throw new TypeError("boom");
		});
		expect(error).toHaveBeenCalledOnce();
		expect(lines[0]).toMatchObject({ level: "error", outcome: "TypeError" });
	});
});

describe("locale header for server functions", () => {
	it("sends the page locale with every server function call", async () => {
		overwriteGetLocale(() => "ne");
		const next = vi.fn((options: unknown) => options);
		const passed = await stepOf(localeFunctionMiddleware, "client")({ next });
		expect(passed).toEqual({ headers: { [LOCALE_HEADER]: "ne" } });
	});
});

describe("error normalisation middleware", () => {
	it("passes results through and turns thrown errors into AppErrors carrying the request id", async () => {
		const step = stepOf(errorNormalizationMiddleware, "server");
		const ok = await step({ next: async () => "ok", context: { requestId: "req-1" } });
		expect(ok).toBe("ok");
		vi.spyOn(console, "error").mockImplementation(() => {});
		const failure = await Promise.resolve(
			step({
				next: async () => {
					throw new Error("db password=hunter2");
				},
				context: { requestId: "req-2" },
			}),
		).catch((caught: unknown) => caught);
		expect(failure).toBeInstanceOf(AppError);
		expect(failure).toMatchObject({ code: "INTERNAL", requestId: "req-2", message: "Internal error" });
	});
});

describe("maintenance (decision 0308)", () => {
	it("refuses every server function with the maintenance error while the switch is on", async () => {
		const step = stepOf(errorNormalizationMiddleware, "server");
		const env = serverEnv as { MAINTENANCE_MODE: boolean };
		env.MAINTENANCE_MODE = true;
		try {
			const next = vi.fn(async () => "ok");
			const failure = await Promise.resolve(step({ next, context: { requestId: "req-3" } })).catch(
				(caught: unknown) => caught,
			);
			expect(next).not.toHaveBeenCalled();
			expect(failure).toMatchObject({
				code: "UPSTREAM_UNAVAILABLE",
				status: 503,
				reason: "maintenance",
				requestId: "req-3",
			});
		} finally {
			env.MAINTENANCE_MODE = false;
		}
	});
});

describe("security headers middleware", () => {
	const run = async (contentType: string) => {
		const { securityHeadersMiddleware } = await import("@/middleware/security-headers");
		let nonce = "";
		const result = (await stepOf(
			securityHeadersMiddleware,
			"server",
		)({
			request: new Request("https://app.example/admin?tab=1"),
			next: async (options: { context: { nonce: string } }) => {
				nonce = options.context.nonce;
				return { response: new Response("<html></html>", { headers: { "content-type": contentType } }) };
			},
		})) as { response: Response };
		const headers = result.response.headers;
		return {
			nonce,
			csp: headers.get("content-security-policy"),
			reportingEndpoints: headers.get("reporting-endpoints"),
		};
	};

	it("gives every request a fresh 128-bit nonce for the router", async () => {
		const first = await run("text/html");
		const second = await run("text/html");
		expect(atob(first.nonce)).toHaveLength(16);
		expect(first.nonce).not.toBe(second.nonce);
	});

	it("sends the CSP with that nonce on HTML responses in production only", async () => {
		expect((await run("text/html; charset=utf-8")).csp).toBeNull(); // dev/test: Vite injects unsigned scripts
		vi.stubEnv("PROD", true);
		const html = await run("text/html; charset=utf-8");
		expect(html.csp).toContain(`'nonce-${html.nonce}'`);
		expect(html.csp).toContain("frame-ancestors 'none'");
		expect((await run("application/json")).csp).toBeNull();
	});

	// marquee:start
	it("opens frames, images and requests to any https host, and a worker from this origin, on Marquee's ad pages only (decision 0301)", async () => {
		vi.doMock("@/server/marquee/player/csp", () => ({
			marqueeCspOrigins: async () => ({ embed: ["https://player.example"], img: [], connect: [], worker: [] }),
		}));
		vi.stubEnv("VITE_MONETAG_TAG_URL", "https://ads.example/88/tag.min.js");
		vi.stubEnv("VITE_MONETAG_ZONE", "311177");
		vi.stubEnv("PROD", true);
		vi.resetModules();
		const { securityHeadersMiddleware } = await import("@/middleware/security-headers");
		const headersAt = async (path: string) => {
			const result = (await stepOf(
				securityHeadersMiddleware,
				"server",
			)({
				request: new Request(`https://app.example${path}`),
				next: async () => ({ response: new Response("<html></html>", { headers: { "content-type": "text/html" } }) }),
			})) as { response: Response };
			return result.response.headers;
		};
		const csp = async (path: string) => (await headersAt(path)).get("content-security-policy") ?? "";
		/** A directive's sources, by name. */
		const directives = (policy: string) =>
			Object.fromEntries(
				policy.split("; ").map((part) => {
					const [name = "", ...sources] = part.split(" ");
					return [name, sources];
				}),
			) as Record<string, string[] | undefined>;
		const ads = directives(await csp("/ne/app/marquee/search"));
		for (const name of ["frame-src", "img-src", "connect-src"]) expect(ads[name], name).toContain("https:");
		expect(ads["frame-src"]).toContain("https://player.example");
		expect(ads["worker-src"]).toEqual(["'self'"]);
		// Scripts stay nonce-only: the tag comes through 'strict-dynamic', never through a host.
		expect(ads["script-src"]).not.toContain("https:");
		for (const path of ["/app/marquee/watch/movie/550", "/admin/marquee", "/"]) {
			const strict = directives(await csp(path));
			for (const name of ["frame-src", "img-src", "connect-src"])
				expect(strict[name] ?? [], `${path} ${name}`).not.toContain("https:");
			expect(strict["worker-src"], path).toBeUndefined();
		}
		// Monetag's scripts write strings to sinks no policy can vet: no Trusted Types there (decision 0375).
		const reportOnly = "content-security-policy-report-only";
		expect((await headersAt("/ne/app/marquee/search")).get(reportOnly)).toBeNull();
		expect((await headersAt("/app/marquee/watch/movie/550")).get(reportOnly)).toContain("require-trusted-types-for");
		vi.doUnmock("@/server/marquee/player/csp");
	});
	// marquee:end

	it("reports violations to this origin's /api/csp-report (production only)", async () => {
		expect((await run("text/html")).reportingEndpoints).toBeNull();
		vi.stubEnv("PROD", true);
		const html = await run("text/html");
		expect(html.reportingEndpoints).toBe('csp="https://app.example/api/csp-report"');
		expect(html.csp).toContain("report-uri https://app.example/api/csp-report; report-to csp");
	});

	/*
	 * The origins that come from configuration, set here rather than read from the machine's .env:
	 * CI has none of them, so without these the branches ran on a laptop and nowhere else (CI's
	 * coverage of src/middleware fell under its floor, after Task 127).
	 */
	const cspOf = async (path: string) => {
		const { securityHeadersMiddleware } = await import("@/middleware/security-headers");
		const result = (await stepOf(
			securityHeadersMiddleware,
			"server",
		)({
			request: new Request(`https://app.example${path}`),
			next: async () => ({ response: new Response("<html></html>", { headers: { "content-type": "text/html" } }) }),
		})) as { response: Response };
		return result.response.headers.get("content-security-policy") ?? "";
	};

	it("adds Cloudinary's and Turnstile's origins only when they are configured", async () => {
		vi.stubEnv("PROD", true);
		vi.doMock("@/server/attachments/store", () => ({
			imageStore: {
				config: {
					apiBase: "https://api.cloudinary.example/v1_1/demo",
					deliveryBase: "https://res.cloudinary.example/demo",
				},
			},
		}));
		vi.resetModules();
		const { serverEnv: env } = await import("@/server/env");
		const settable = env as { TURNSTILE_SITE_KEY?: string };
		const before = settable.TURNSTILE_SITE_KEY;
		settable.TURNSTILE_SITE_KEY = "site-key";
		try {
			const configured = await cspOf("/");
			expect(configured).toContain("https://api.cloudinary.example");
			expect(configured).toContain("https://res.cloudinary.example");
			expect(configured).toContain("https://challenges.cloudflare.com");

			vi.doMock("@/server/attachments/store", () => ({ imageStore: null }));
			vi.resetModules();
			const fresh = (await import("@/server/env")).serverEnv as { TURNSTILE_SITE_KEY?: string };
			const freshBefore = fresh.TURNSTILE_SITE_KEY;
			fresh.TURNSTILE_SITE_KEY = undefined;
			try {
				const bare = await cspOf("/");
				expect(bare).not.toContain("cloudinary");
				expect(bare).not.toContain("challenges.cloudflare.com");
			} finally {
				fresh.TURNSTILE_SITE_KEY = freshBefore;
			}
		} finally {
			settable.TURNSTILE_SITE_KEY = before;
			vi.doUnmock("@/server/attachments/store");
			vi.resetModules();
		}
	});

	it("tries Trusted Types out report-only by default, and enforces or drops them by CSP_TRUSTED_TYPES (decision 0375)", async () => {
		vi.stubEnv("PROD", true);
		const headersIn = async (mode: "report" | "enforce" | "off") => {
			vi.resetModules();
			// The parsed environment is read-only to the app; a test sets the one value it varies.
			((await import("@/server/env")).serverEnv as { CSP_TRUSTED_TYPES: string }).CSP_TRUSTED_TYPES = mode;
			const { securityHeadersMiddleware } = await import("@/middleware/security-headers");
			const result = (await stepOf(
				securityHeadersMiddleware,
				"server",
			)({
				request: new Request("https://app.example/apps/notes"),
				next: async () => ({ response: new Response("<html></html>", { headers: { "content-type": "text/html" } }) }),
			})) as { response: Response };
			const headers = result.response.headers;
			return {
				csp: headers.get("content-security-policy") ?? "",
				reportOnly: headers.get("content-security-policy-report-only"),
			};
		};
		try {
			const report = await headersIn("report");
			expect(report.reportOnly).toContain("require-trusted-types-for 'script'; trusted-types default safe-html");
			expect(report.reportOnly).toContain("report-uri https://app.example/api/csp-report; report-to csp");
			expect(report.csp).not.toContain("trusted-types");
			const enforce = await headersIn("enforce");
			expect(enforce.reportOnly).toBeNull();
			expect(enforce.csp).toContain("require-trusted-types-for 'script'");
			const off = await headersIn("off");
			expect(off.reportOnly).toBeNull();
			expect(off.csp).not.toContain("trusted-types");
		} finally {
			vi.resetModules();
		}
	});

	it("reports violations under the site's public scheme when a proxy ended TLS (decision 0355)", async () => {
		vi.stubEnv("PROD", true);
		vi.resetModules();
		const env = (await import("@/server/env")).serverEnv as { BETTER_AUTH_URL: string };
		const before = env.BETTER_AUTH_URL;
		env.BETTER_AUTH_URL = "https://app.example";
		try {
			const { securityHeadersMiddleware } = await import("@/middleware/security-headers");
			const reportOf = async (url: string) => {
				const result = (await stepOf(
					securityHeadersMiddleware,
					"server",
				)({
					request: new Request(url),
					next: async () => ({ response: new Response("<html></html>", { headers: { "content-type": "text/html" } }) }),
				})) as { response: Response };
				return result.response.headers.get("content-security-policy") ?? "";
			};
			expect(await reportOf("http://app.example/")).toContain("report-uri https://app.example/api/csp-report;");
			// Another host keeps the request's own scheme.
			expect(await reportOf("http://other.example/")).toContain("report-uri http://other.example/api/csp-report;");
		} finally {
			env.BETTER_AUTH_URL = before;
			vi.resetModules();
		}
	});

	// Since decision 0470 every installable section serves its own worker, push keys or not (0380's push handlers moved into it).
	it("lets the installable sections' pages register their worker, whether push is configured or not (decisions 0380, 0470)", async () => {
		vi.stubEnv("PROD", true);
		type Keys = { VAPID_PUBLIC_KEY?: string | undefined; VAPID_PRIVATE_KEY?: string | undefined };
		const withKeys = async (keys: Keys, check: () => Promise<void>) => {
			vi.resetModules();
			const env = (await import("@/server/env")).serverEnv as Keys;
			const before = { VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY };
			Object.assign(env, keys);
			try {
				await check();
			} finally {
				Object.assign(env, before);
			}
		};
		await withKeys({ VAPID_PUBLIC_KEY: `B${"A".repeat(86)}`, VAPID_PRIVATE_KEY: "A".repeat(43) }, async () => {
			expect(await cspOf("/app/taskline/settings")).toContain("worker-src 'self'"); // @taskline
			expect(await cspOf("/ne/app/kharcha/settings/notifications")).toContain("worker-src 'self'"); // @kharcha
			expect(await cspOf("/apps")).toContain("worker-src 'self'"); // @apps
			// The portfolio is no installable section: its pages get no worker.
			expect(await cspOf("/")).not.toContain("worker-src");
		});
		await withKeys({ VAPID_PUBLIC_KEY: undefined, VAPID_PRIVATE_KEY: undefined }, async () => {
			expect(await cspOf("/app/taskline/settings")).toContain("worker-src 'self'"); // @taskline
			expect(await cspOf("/app/kharcha/settings/notifications")).toContain("worker-src 'self'"); // @kharcha
			expect(await cspOf("/")).not.toContain("worker-src");
		});
	});

	// chaal:start
	it("lets Chaal's pages start a worker from this origin and read Lichess, and no other page", async () => {
		vi.stubEnv("PROD", true);
		vi.resetModules();
		const { serverEnv: env } = await import("@/server/env");
		const lichess = new URL(env.LICHESS_API_BASE).origin;
		const chaal = await cspOf("/ne/app/chaal/tv");
		expect(chaal).toContain("worker-src 'self'");
		expect(chaal).toMatch(new RegExp(`connect-src [^;]*${lichess.replace(/[.]/g, "[.]")}`));
		const other = await cspOf("/");
		expect(other).not.toContain("worker-src");
		expect(other).not.toContain(lichess);
	});
	// chaal:end
});

describe("Sentry request middleware", () => {
	it("passes results through, and reports an escaping error as unhandled before rethrowing it", async () => {
		const captureException = vi.fn();
		vi.doMock("@sentry/tanstackstart-react", () => ({ captureException }));
		try {
			const { sentryRequestMiddleware } = await import("@/middleware/sentry");
			const step = stepOf(sentryRequestMiddleware, "server");
			expect(await step({ next: async () => "ok" })).toBe("ok");
			expect(captureException).not.toHaveBeenCalled();
			const boom = new Error("boom");
			await expect(
				Promise.resolve(
					step({
						next: async () => {
							throw boom;
						},
					}),
				),
			).rejects.toBe(boom);
			expect(captureException).toHaveBeenCalledWith(boom, {
				mechanism: { type: "auto.middleware.tanstackstart.request", handled: false },
			});
		} finally {
			vi.doUnmock("@sentry/tanstackstart-react");
		}
	});
});

// apps:start
describe("noindex header middleware", () => {
	it("says noindex, nofollow in the response's headers", async () => {
		const { noindexHeaderMiddleware } = await import("@/middleware/robots");
		const result = (await stepOf(
			noindexHeaderMiddleware,
			"server",
		)({ next: async () => ({ response: new Response("ok") }) })) as { response: Response };
		expect(result.response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
	});
});

describe("short-link middleware (decision 0191)", () => {
	it("hands the link's answer for the path's decoded slug to the route, and a malformed or missing slug as none", async () => {
		const shortLinkResponse = vi.fn(async (_db: unknown, slug: string) =>
			slug ? new Response(null, { status: 302, headers: { location: `https://target.example/${slug}` } }) : null,
		);
		vi.doMock("@/server/apps/links/redirect", () => ({ shortLinkResponse }));
		vi.doMock("@/server/auth/client-ip", () => ({
			trustedClientIp: () => "203.0.113.9",
			clientIpHash: (ip: string) => `hash:${ip}`,
		}));
		try {
			const { shortLinkMiddleware } = await import("@/middleware/short-links");
			const step = stepOf(shortLinkMiddleware, "server");
			const answer = async (path: string) => {
				const next = vi.fn(async (options: { context: { shortLink: Response | null } }) => options.context.shortLink);
				return (await step({ request: new Request(`https://app.example${path}`), next })) as Response | null;
			};
			expect((await answer("/ne/l/caf%C3%A9/"))?.headers.get("location")).toBe("https://target.example/café");
			expect(shortLinkResponse).toHaveBeenLastCalledWith(
				expect.anything(),
				"café",
				expect.any(Request),
				"hash:203.0.113.9",
			);
			expect(await answer("/l/%E0")).toBeNull();
			expect(await answer("/l/")).toBeNull();
			expect(shortLinkResponse).toHaveBeenLastCalledWith(
				expect.anything(),
				"",
				expect.any(Request),
				"hash:203.0.113.9",
			);
		} finally {
			vi.doUnmock("@/server/apps/links/redirect");
			vi.doUnmock("@/server/auth/client-ip");
		}
	});
});
// apps:end
