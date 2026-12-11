import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, inject, it } from "vitest";
import { type AppErrorCode, HTTP_STATUS } from "@/lib/errors";
import { E2E } from "../../e2e/harness/config.ts";
import { apiFetch, headerProblems, leakProblems } from "../utils/api-contract";

/**
 * G33: every server route's contract over HTTP, against the harness's production build (decision
 * 0400). The routes are read from the tree: vite.config.ts's Nitro routes and the Start routes
 * under src/routes/api. Each needs a row below (a test fails without one, and for a row whose route
 * is gone); what a route accepts is read from its file (`defineApiRoute`'s options, `defineCron`):
 *
 * - the secret: none, or a wrong one, is a 401;
 * - another method: a 405 with `Allow` (a Nitro route registered for one method passes it on to
 *   the app: a 404, or the sign-in redirect of the pages under it);
 * - a route for a signed-in caller: 401 signed out;
 * - a same-origin route: a cross-site POST is a 403;
 * - a body past its limit is a 400 unread; a route that reads JSON answers anything else 422;
 * - a rate limit: the request past it is a 429 with `Retry-After` (the counts are reset after);
 * - every refusal is problem JSON with the answer's request id; every answer has the security
 *   headers and shows no stack and no SQL.
 */

type Row = {
	/** The URL to call, when the route's path has a parameter or a wildcard. */
	url?: string;
	/** The route's bearer secret, as the harness configures it. */
	secret?: string;
	/** The file that writes the route's options, when its route file only passes them on. */
	optionsIn?: string;
	/** A stream stays open: its answer is never read whole, and no plain call is made. */
	stream?: true;
	/** Headers it sets otherwise on purpose, with the reason in a comment. */
	headers?: Record<string, string>;
};

const MARQUEE_COOP = { "cross-origin-opener-policy": "same-origin-allow-popups" }; // @marquee

/** Every server route, by the path it is registered at. */
const ROUTES: Record<string, Row> = {
	"/api/health": {},
	"/api/auth/$": { url: "/api/auth/get-session" },
	"/api/client-errors": {},
	"/api/csp-report": {},
	"/api/account/export": {},
	"/api/portfolio/ask": {}, // @portfolio
	"/api/cron/attachments": { secret: E2E.cronSecret },
	"/api/cron/guests": { secret: E2E.cronSecret },
	"/manifest.webmanifest": {},
	"/ne/manifest.webmanifest": {},
	"/sw.js": {},
	"/apps/manifest.webmanifest": {}, // @apps
	"/ne/apps/manifest.webmanifest": {}, // @apps
	"/apps/sw.js": {}, // @apps
	"/ne/apps/sw.js": {}, // @apps
	"/api/cron/taskline": { secret: E2E.cronSecret }, // @taskline
	"/app/taskline/manifest.webmanifest": {}, // @taskline
	"/ne/app/taskline/manifest.webmanifest": {}, // @taskline
	"/app/taskline/sw.js": {}, // @taskline
	"/ne/app/taskline/sw.js": {}, // @taskline
	"/api/cron/marquee": { secret: E2E.cronSecret }, // @marquee
	// The placeholder player is framed by Marquee's own pages (decision 0230).
	"/marquee/api/**": { url: "/marquee/api/1/movie/550", headers: { "x-frame-options": "SAMEORIGIN" } }, // @marquee
	// Marquee's paths keep the window an ad opens (vite.config.ts's routeRules, decision 0301).
	"/app/marquee/manifest.webmanifest": { headers: MARQUEE_COOP }, // @marquee
	"/ne/app/marquee/manifest.webmanifest": { headers: MARQUEE_COOP }, // @marquee
	"/api/marquee/probe": { secret: E2E.probeSecret, optionsIn: "src/server/marquee/player/probe.ts" }, // @marquee
	"/api/chaal/oauth/start": {}, // @chaal
	"/api/chaal/oauth/callback": {}, // @chaal
	"/api/chaal/stream/events": { stream: true }, // @chaal
	"/api/chaal/stream/game/**": { url: "/api/chaal/stream/game/abcd1234", stream: true }, // @chaal
	"/api/chaal/stream/challenge": { stream: true }, // @chaal
	"/api/chaal/stream/seek": { stream: true }, // @chaal
	"/api/cron/chaal": { secret: E2E.cronSecret }, // @chaal
	"/app/chaal/manifest.webmanifest": {}, // @chaal
	"/ne/app/chaal/manifest.webmanifest": {}, // @chaal
	"/app/chaal/sw.js": {}, // @chaal
	"/ne/app/chaal/sw.js": {}, // @chaal
	"/app/kharcha/manifest.webmanifest": {}, // @kharcha
	"/ne/app/kharcha/manifest.webmanifest": {}, // @kharcha
	"/api/cron/kharcha": { secret: E2E.cronSecret }, // @kharcha
	"/api/kharcha/unsubscribe": {}, // @kharcha
	"/app/kharcha/sw.js": {}, // @kharcha
	"/ne/app/kharcha/sw.js": {}, // @kharcha
};

type Registered = { path: string; file: string; nitroMethod?: string };

/** vite.config.ts's Nitro routes: path, handler file and the one method Nitro passes, if any. */
function nitroRoutes(): Registered[] {
	const config = readFileSync("vite.config.ts", "utf8");
	return [
		...config.matchAll(/"(\/[^"]*)":\s*\{\s*handler:\s*"\.\/(src\/server\/routes\/[^"]+)"(?:,\s*method:\s*"(\w+)")?/g),
	].map(([, path = "", file = "", nitroMethod]) => ({ path, file, ...(nitroMethod ? { nitroMethod } : {}) }));
}

/** The Start routes under src/routes/api: the path each `createFileRoute` names, and its file. */
function startRoutes(dir = join("src", "routes", "api")): Registered[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const file = join(dir, entry.name);
		if (entry.isDirectory()) return startRoutes(file);
		const path = /createFileRoute\("([^"]+)"\)/.exec(readFileSync(file, "utf8"))?.[1];
		return path ? [{ path, file: file.replaceAll("\\", "/") }] : [];
	});
}

type Options = {
	methods: string[];
	auth?: string;
	secret: boolean;
	sameOrigin: boolean;
	rateLimit?: number;
	bodyLimit: number;
	readsJson: boolean;
};

/** A route's options as its file writes them (simple literals: `8 * 1024`, `2_048`). */
function optionsOf(file: string): Options | string {
	const source = readFileSync(file, "utf8");
	if (/defineCron\(/.test(source))
		return { methods: ["GET"], secret: true, sameOrigin: false, bodyLimit: 65_536, readsJson: false };
	const methods = /methods:\s*\[([^\]]*)\]/.exec(source)?.[1];
	if (!methods) return `${file} writes no \`methods\`: give its row \`optionsIn\``;
	const limit = /bodyLimit:\s*([\d_]+(?:\s*\*\s*[\d_]+)*)/.exec(source)?.[1];
	const rate = /rateLimit:\s*\{\s*max:\s*(\d+)/.exec(source)?.[1];
	const auth = /\bauth:\s*"(\w+)"/.exec(source)?.[1];
	return {
		methods: [...methods.matchAll(/"(\w+)"/g)].map(([, method = ""]) => method),
		...(auth ? { auth } : {}),
		secret: /\bsecret:/.test(source),
		sameOrigin: /sameOrigin:\s*true/.test(source),
		...(rate ? { rateLimit: Number(rate) } : {}),
		bodyLimit: limit
			? limit
					.split("*")
					.map((part) => Number(part.trim().replaceAll("_", "")))
					.reduce((product, part) => product * part, 1)
			: 65_536,
		readsJson: /await json\(\)/.test(source),
	};
}

const cookies = inject("apiCookies");
const registered = [...startRoutes(), ...nitroRoutes()];
const ran = { routes: 0, plain: 0, secret: 0, method: 0, auth: 0, sameOrigin: 0, bodyLimit: 0, json: 0, rateLimit: 0 };

/** What is wrong with a refusal: its status, problem JSON with its code and the answer's request id. */
async function refusalProblem(response: Response, code: AppErrorCode): Promise<string | null> {
	const status = HTTP_STATUS[code];
	if (response.status !== status) return `expected ${status} ${code}, got ${response.status}`;
	if (!response.headers.get("content-type")?.startsWith("application/problem+json")) {
		return `${code} as ${response.headers.get("content-type")}, not problem JSON`;
	}
	const body = (await response.clone().json()) as { code?: string; requestId?: string };
	if (body.code !== code) return `${status} with code ${body.code}`;
	if (body.requestId !== response.headers.get("x-request-id")) return `${code} without the answer's request id`;
	return null;
}

afterAll(async () => {
	await fetch(`${E2E.harnessURL}/e2e/reset-rate-limits`, { method: "POST" });
});

describe("every server route over HTTP", () => {
	it("has a row for every route in the tree, and none for a route that is gone", () => {
		const paths = registered.map((route) => route.path);
		expect(paths.length).toBeGreaterThan(0);
		expect(paths.filter((path) => !(path in ROUTES))).toEqual([]);
		expect(Object.keys(ROUTES).filter((path) => !paths.includes(path))).toEqual([]);
	});

	for (const route of registered) {
		const row = ROUTES[route.path];
		if (!row) continue;
		it.concurrent(`${route.path}: secret, method, auth, origin, body and rate limit`, async () => {
			const options = optionsOf(row.optionsIn ?? route.file);
			if (typeof options === "string") throw new Error(options);
			ran.routes += 1;
			const url = row.url ?? route.path;
			const problems: string[] = [];
			const bearer: Record<string, string> = row.secret ? { authorization: `Bearer ${row.secret}` } : {};
			/** Calls the route and notes what is wrong with the answer, and with its outcome. */
			const check = async (
				what: keyof typeof ran,
				init: RequestInit & { headers?: Record<string, string> },
				outcome: (response: Response) => Promise<string | null> | string | null,
			) => {
				ran[what] += 1;
				const response = await apiFetch(url, init);
				const expected = { ...headersExpected(row) };
				const wire = headerProblems(response).filter((problem) => !((problem.split(":")[0] ?? "") in expected));
				for (const [name, value] of Object.entries(expected)) {
					if (response.headers.get(name) !== value) wire.push(`${name}: ${response.headers.get(name) ?? "missing"}`);
				}
				const problem = await outcome(response);
				const body = row.stream && response.ok ? "" : await response.text();
				if (row.stream && response.ok) await response.body?.cancel();
				for (const each of [problem, ...wire, ...leakProblems(body)]) if (each) problems.push(`${what}: ${each}`);
			};

			// Allowed by the route and by Nitro's registration.
			const allowed = route.nitroMethod ? [route.nitroMethod] : options.methods;
			const post = allowed.includes("POST");

			if (options.secret) {
				await check("secret", { method: allowed[0] }, (response) => refusalProblem(response, "UNAUTHORIZED"));
				await check("secret", { method: allowed[0], headers: { authorization: "Bearer wrong" } }, (response) =>
					refusalProblem(response, "UNAUTHORIZED"),
				);
			}
			await check("method", { method: "PATCH", headers: bearer }, async (response) => {
				if (route.nitroMethod) {
					const passedOn = [301, 302, 303, 307, 308, 404].includes(response.status);
					return passedOn ? null : `PATCH: expected the app's 404 or redirect, got ${response.status}`;
				}
				const refused = await refusalProblem(response, "METHOD_NOT_ALLOWED");
				const allow = response.headers.get("allow");
				return refused ?? (allow === options.methods.join(", ") ? null : `Allow: ${allow}`);
			});
			if (options.auth === "user" || options.auth === "session") {
				await check("auth", { method: allowed[0] }, (response) => refusalProblem(response, "UNAUTHORIZED"));
			}
			if (options.sameOrigin && post) {
				await check(
					"sameOrigin",
					{
						method: "POST",
						headers: { "sec-fetch-site": "cross-site", "content-type": "application/json" },
						body: "{}",
					},
					(response) => refusalProblem(response, "FORBIDDEN"),
				);
			}
			const sameSite = { ...bearer, "sec-fetch-site": "same-origin", "content-type": "application/json" };
			if (post) {
				await check(
					"bodyLimit",
					{ method: "POST", headers: sameSite, body: "x".repeat(options.bodyLimit + 1) },
					(response) => refusalProblem(response, "BAD_REQUEST"),
				);
			}
			if (post && options.readsJson) {
				await check("json", { method: "POST", headers: sameSite, body: "{not json" }, (response) =>
					refusalProblem(response, "VALIDATION"),
				);
			}
			if (options.rateLimit) {
				// The cheapest request each allows: a GET (as a member, where it needs a caller), else bad JSON.
				const init = post
					? { method: "POST", headers: sameSite, body: "{not json" }
					: { method: "GET", headers: { ...bearer, cookie: cookies.member } };
				for (let index = 0; index < options.rateLimit; index++) {
					const response = await apiFetch(url, init);
					await response.body?.cancel();
				}
				await check("rateLimit", init, async (response) => {
					const refused = await refusalProblem(response, "RATE_LIMITED");
					const retry = Number(response.headers.get("retry-after"));
					return refused ?? (retry > 0 ? null : `Retry-After: ${response.headers.get("retry-after")}`);
				});
			}
			if (!row.stream && !options.secret && allowed.includes("GET")) {
				await check("plain", { method: "GET" }, (response) =>
					response.status < 500 ? null : `GET answered ${response.status}`,
				);
			}
			expect(problems).toEqual([]);
		});
	}

	// Runs last: every route was checked, and each kind of check ran (the core alone has every kind).
	it("checked every route", () => {
		expect(ran.routes).toBe(registered.length);
		for (const what of ["secret", "method", "auth", "sameOrigin", "bodyLimit", "json", "rateLimit"] as const) {
			expect(ran[what], what).toBeGreaterThan(0);
		}
	});
});

/** The headers a row says its route sets otherwise. */
const headersExpected = (row: Row): Record<string, string> => row.headers ?? {};
