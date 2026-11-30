import { afterEach, describe, expect, it, vi } from "vitest";
import { serverEnv } from "@/server/env";
import { publicFormGuards, verifyTurnstile } from "@/server/http/turnstile";

/**
 * The captcha check of a public form (decision 0128, recipes.md "Contact form"): only Cloudflare's
 * yes lets a form through; no token, a no or an unreachable Cloudflare refuse (Part 9 Task 123).
 */

vi.mock("@tanstack/react-start/server", () => ({
	getRequest: () => new Request("https://app.example.com/contact"),
	getRequestIP: () => "203.0.113.7",
}));

const env = serverEnv as { TURNSTILE_SECRET_KEY?: string };
afterEach(() => {
	env.TURNSTILE_SECRET_KEY = undefined;
});

/** A stand-in for Cloudflare that answers `answer` and keeps what it was sent. */
const cloudflare = (answer: () => Promise<Response>) => {
	const bodies: URLSearchParams[] = [];
	const fetcher: typeof fetch = async (_url, init) => {
		if (init?.body instanceof URLSearchParams) bodies.push(init.body);
		return answer();
	};
	return { fetcher, bodies };
};

describe("verifyTurnstile", () => {
	it("passes only when Cloudflare says success, and sends the secret, the token and the address", async () => {
		const yes = cloudflare(async () => Response.json({ success: true }));
		expect(await verifyTurnstile("secret", "token", "203.0.113.7", yes.fetcher)).toBe(true);
		expect(Object.fromEntries(yes.bodies[0] ?? [])).toEqual({
			secret: "secret",
			response: "token",
			remoteip: "203.0.113.7",
		});
		const no = cloudflare(async () => Response.json({ success: false, "error-codes": ["timeout-or-duplicate"] }));
		expect(await verifyTurnstile("secret", "token", undefined, no.fetcher)).toBe(false);
		expect(no.bodies[0]?.has("remoteip")).toBe(false);
		const truthy = cloudflare(async () => Response.json({ success: "true" }));
		expect(await verifyTurnstile("secret", "token", undefined, truthy.fetcher)).toBe(false);
	});

	it("refuses without a token, without asking", async () => {
		const unused = cloudflare(async () => Response.json({ success: true }));
		expect(await verifyTurnstile("secret", undefined, undefined, unused.fetcher)).toBe(false);
		expect(unused.bodies).toHaveLength(0);
	});

	it("refuses when Cloudflare can't be reached or answers nonsense", async () => {
		const down = cloudflare(async () => {
			throw new TypeError("fetch failed");
		});
		expect(await verifyTurnstile("secret", "token", undefined, down.fetcher)).toBe(false);
		const html = cloudflare(async () => new Response("<html>", { status: 502 }));
		expect(await verifyTurnstile("secret", "token", undefined, html.fetcher)).toBe(false);
	});
});

describe("publicFormGuards", () => {
	it("gives the client's address, its keyed hash, and no captcha unless Turnstile is configured", () => {
		const guards = publicFormGuards();
		expect(guards.ip).toBe("203.0.113.7");
		expect(guards.ipHash).toMatch(/^[0-9a-f]{32}$/);
		expect(guards.verifyCaptcha).toBeNull();
		env.TURNSTILE_SECRET_KEY = "secret";
		expect(publicFormGuards().verifyCaptcha).toBeTypeOf("function");
	});
});
