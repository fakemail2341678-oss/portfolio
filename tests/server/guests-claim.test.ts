import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/server/db/schema";
import { GUEST_CLAIM_COOKIE, guestClaimValue } from "@/server/guests/claim-cookie";
import { createTestDb } from "../utils/test-db";

/**
 * Claiming through the browser's `guest_claim` cookie (`claimFromCookie`, decision 0186): the
 * signed cookie names the guest, the claim moves its rows, and the cookie goes either way.
 * Start's cookie helpers are stubbed; the claim runs on PGlite (decision 0412, G24).
 */
const cookies = vi.hoisted(() => ({
	value: undefined as string | undefined,
	deleted: [] as Array<[string, unknown]>,
}));
vi.mock("@tanstack/react-start/server", () => ({
	getCookie: (name: string) => (name === "guest_claim" ? cookies.value : undefined),
	deleteCookie: (name: string, options: unknown) => cookies.deleted.push([name, options]),
}));

const { claimFromCookie } = await import("@/server/guests/service");

let env: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
	env = await createTestDb("admin-1", (db) =>
		db.insert(schema.user).values([
			{ id: "member", name: "Member", email: "member@example.com", role: "user" },
			{ id: "guest-1", name: "Guest", email: "g@anonymous.placeholder.invalid", isAnonymous: true },
		]),
	);
}, 60_000);
afterAll(() => env.close());
beforeEach(async () => {
	await env.reset();
	cookies.value = undefined;
	cookies.deleted.length = 0;
});

const guestExists = async () =>
	(await env.db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, "guest-1"))).length === 1;

describe("claimFromCookie", () => {
	it("claims the guest the cookie names, then deletes the cookie", async () => {
		expect(GUEST_CLAIM_COOKIE).toBe("guest_claim");
		cookies.value = guestClaimValue("guest-1");
		expect(await claimFromCookie(env.db, "member")).toEqual({ claimed: true });
		expect(await guestExists()).toBe(false);
		expect(cookies.deleted).toEqual([[GUEST_CLAIM_COOKIE, { path: "/" }]]);
	});

	it("claims nothing without a cookie, or with one not signed by the app, and leaves it", async () => {
		expect(await claimFromCookie(env.db, "member")).toEqual({ claimed: false });
		cookies.value = "guest-1.forged";
		expect(await claimFromCookie(env.db, "member")).toEqual({ claimed: false });
		expect(await guestExists()).toBe(true);
		expect(cookies.deleted).toEqual([]);
	});

	it("deletes the cookie of a guest already gone, claiming nothing", async () => {
		cookies.value = guestClaimValue("guest-gone");
		expect(await claimFromCookie(env.db, "member")).toEqual({ claimed: false });
		expect(cookies.deleted).toEqual([[GUEST_CLAIM_COOKIE, { path: "/" }]]);
	});
});
