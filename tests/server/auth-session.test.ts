import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/server/db/schema";
import { serverEnv } from "@/server/env";
import { createTestDb } from "../utils/test-db";

/**
 * The request's session (src/server/auth/session.ts, decision 0153): Better Auth's answer, the
 * role and the permissions from the database, a guest with none, an admin without a second
 * factor with none while AUTH_REQUIRE_ADMIN_2FA is on, and the impersonating admin kept (Part 9
 * Task 123). Better Auth itself is stubbed: what it checks is its own.
 */

type BetterAuthAnswer = {
	user: Record<string, unknown> & { id: string };
	session: { impersonatedBy?: string | null };
} | null;

const answer = vi.hoisted(() => ({ value: null as BetterAuthAnswer, headers: new Headers() }));
vi.mock("@/server/auth/auth", () => ({ auth: { api: { getSession: async () => answer.value } } }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeaders: () => answer.headers }));
const env = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/server/db/client", () => ({
	get db() {
		return env.db;
	},
}));

const { getServerSession, sentSessionCookie } = await import("@/server/auth/session");

let testDb: Awaited<ReturnType<typeof createTestDb>>;
const settings = serverEnv as { AUTH_REQUIRE_ADMIN_2FA: boolean };

beforeAll(async () => {
	testDb = await createTestDb("admin-1", (db) =>
		db.insert(schema.user).values([
			{ id: "member-1", name: "Member", email: "member@example.com" },
			{ id: "guest-1", name: "Guest", email: "guest@anonymous.invalid", isAnonymous: true },
		]),
	);
	env.db = testDb.db;
});
afterAll(() => testDb.close());
beforeEach(() => {
	settings.AUTH_REQUIRE_ADMIN_2FA = false;
	answer.headers = new Headers();
});

const signedIn = (user: Record<string, unknown> & { id: string }, impersonatedBy: string | null = null) => {
	answer.value = { user: { email: `${user.id}@example.com`, name: user.id, ...user }, session: { impersonatedBy } };
};

describe("getServerSession", () => {
	it("is null with no session", async () => {
		answer.value = null;
		expect(await getServerSession()).toBeNull();
	});

	it("gives an admin every permission of their role, and a user none", async () => {
		signedIn({ id: "admin-1", role: "admin", twoFactorEnabled: true });
		const admin = await getServerSession();
		expect(admin?.user).toMatchObject({ id: "admin-1", role: "admin", twoFactorEnabled: true });
		expect(admin?.permissions.length).toBeGreaterThan(0);

		signedIn({ id: "member-1", role: "something-else" });
		const member = await getServerSession();
		expect(member?.user.role).toBe("user");
		expect(member?.permissions).toEqual([]);
	});

	it("gives a guest no permissions, and says it is a guest", async () => {
		signedIn({ id: "guest-1", role: "admin", isAnonymous: true });
		expect(await getServerSession()).toMatchObject({ permissions: [], isAnonymous: true });
	});

	it("holds back an admin's permissions until they turn on two-factor, when that is required", async () => {
		settings.AUTH_REQUIRE_ADMIN_2FA = true;
		signedIn({ id: "admin-1", role: "admin", twoFactorEnabled: false }, "someone");
		expect(await getServerSession()).toMatchObject({
			permissions: [],
			twoFactorRequired: true,
			impersonatedBy: "someone",
		});
		signedIn({ id: "admin-1", role: "admin", twoFactorEnabled: true });
		expect((await getServerSession())?.twoFactorRequired).toBeUndefined();
	});

	it("keeps who is impersonating", async () => {
		signedIn({ id: "member-1", role: "user" }, "admin-1");
		expect(await getServerSession()).toMatchObject({ impersonatedBy: "admin-1" });
	});
});

describe("sentSessionCookie", () => {
	it("says whether the request carried Better Auth's session cookie", () => {
		expect(sentSessionCookie()).toBe(false);
		answer.headers = new Headers({ cookie: "better-auth.session_token=abc.def" });
		expect(sentSessionCookie()).toBe(true);
	});
});
