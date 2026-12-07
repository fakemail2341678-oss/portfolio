import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_SCOPE_COOKIE } from "@/lib/guests";
import type { AfterHookContext } from "@/server/auth/hooks";
import { GUEST_CLAIM_COOKIE } from "@/server/guests/claim-cookie";

/**
 * Better Auth's side of guest sessions (decisions 0185 and 0186): a new guest gets the claim
 * cookie and its sample rows, a guest who signs up or in has their rows moved, and neither
 * failure breaks the sign-in (Part 9 Task 123). The seeding and claiming are tested in
 * guests.test.ts; here they are stubbed.
 */

const calls = vi.hoisted(() => ({
	seed: vi.fn(async (..._args: unknown[]) => {}),
	claim: vi.fn(async (..._args: unknown[]) => true),
	logs: [] as Array<[string, string]>,
}));
vi.mock("@/server/db/client", () => ({ db: {} }));
vi.mock("@/server/guests/service", () => ({ seedGuest: calls.seed, claimGuest: calls.claim }));
vi.mock("@/server/log", () => ({
	log: (level: string, message: string) => calls.logs.push([level, message]),
	errorFields: () => ({}),
}));

const { linkGuest, startGuest } = await import("@/server/guests/auth-hooks");

beforeEach(() => {
	calls.seed.mockReset();
	calls.claim.mockReset();
	calls.claim.mockResolvedValue(true);
	calls.logs.length = 0;
});

type Cookie = [name: string, value: string, options: { maxAge?: number }];

/** The parts of Better Auth's hook context the guest hooks read and write. */
const hookContext = (path: string, user: object | null, cookies: Record<string, string> = {}) => {
	const set: Cookie[] = [];
	const ctx = {
		path,
		request: new Request("https://app.example.com/ne/apps", { headers: { "accept-language": "ne" } }),
		context: { newSession: user ? { user, session: {} } : null },
		getCookie: (name: string) => cookies[name] ?? null,
		setCookie: (name: string, value: string, options: { maxAge?: number }) => set.push([name, value, options]),
	};
	return { ctx: ctx as unknown as AfterHookContext, set };
};

describe("startGuest", () => {
	it("does nothing on another path, or for a session that isn't a guest's", async () => {
		await startGuest(hookContext("/sign-in/email", { id: "g1", isAnonymous: true }).ctx);
		await startGuest(hookContext("/sign-in/anonymous", { id: "u1", isAnonymous: false }).ctx);
		await startGuest(hookContext("/sign-in/anonymous", null).ctx);
		expect(calls.seed).not.toHaveBeenCalled();
	});

	it("sets the claim cookie and seeds the guest's apps", async () => {
		const { ctx, set } = hookContext("/sign-in/anonymous", { id: "g1", isAnonymous: true });
		await startGuest(ctx);
		expect(set.map(([name]) => name)).toEqual([GUEST_CLAIM_COOKIE]);
		expect(calls.seed).toHaveBeenCalledWith(expect.anything(), "g1", expect.any(String), expect.anything());
	});

	it("clears a section's scope cookie once read, and survives a failed seed", async () => {
		calls.seed.mockRejectedValue(new Error("seed broke"));
		const { ctx, set } = hookContext(
			"/sign-in/anonymous",
			{ id: "g1", isAnonymous: true },
			{ [GUEST_SCOPE_COOKIE]: "marquee" },
		);
		await startGuest(ctx);
		expect(set.find(([name]) => name === GUEST_SCOPE_COOKIE)).toEqual([
			GUEST_SCOPE_COOKIE,
			"",
			{ path: "/", maxAge: 0, sameSite: "lax" },
		]);
		expect(calls.logs).toEqual([["error", "guest seed failed"]]);
	});
});

describe("linkGuest", () => {
	const link = () => {
		const set: Cookie[] = [];
		const input = {
			anonymousUser: { user: { id: "g1" } },
			newUser: { user: { id: "u1" } },
			ctx: {
				setCookie: (name: string, value: string, options: { maxAge?: number }) => set.push([name, value, options]),
			},
		};
		return { input, set };
	};

	it("moves the guest's rows to the account and clears the claim cookie", async () => {
		const { input, set } = link();
		await linkGuest(input);
		expect(calls.claim).toHaveBeenCalledWith(expect.anything(), "g1", "u1");
		expect(set).toEqual([[GUEST_CLAIM_COOKIE, "", expect.objectContaining({ maxAge: 0 })]]);
	});

	it("keeps the cookie when there was nothing to claim, and logs a failure without throwing", async () => {
		calls.claim.mockResolvedValue(false);
		const nothing = link();
		await linkGuest(nothing.input);
		expect(nothing.set).toEqual([]);

		calls.claim.mockRejectedValue(new Error("claim broke"));
		const failed = link();
		await linkGuest(failed.input);
		expect(failed.set).toEqual([]);
		expect(calls.logs).toEqual([["error", "guest claim failed"]]);
	});
});
