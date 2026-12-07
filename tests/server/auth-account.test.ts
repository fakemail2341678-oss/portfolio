import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The account's server side over Better Auth (src/server/auth/account.ts and invite.ts, decisions
 * 0133 and 0300): each call takes this request's headers, the current session first in the list,
 * how the caller signs in (passkeys too, 0374), and an invitation's link and expiry (Part 9 Task 123). Better Auth is
 * stood in for; its own rules are its tests', ours are sessions.ts's and password.ts's.
 */

const fake = vi.hoisted(() => ({
	headers: new Headers({ cookie: "better-auth.session_token=abc" }),
	sessions: [] as Array<{ id: string; createdAt: Date; userAgent: string | null }>,
	accounts: [] as Array<{ id: string; providerId: string }>,
	passkeys: [] as Array<Record<string, unknown>>,
	verifications: [] as Array<{ identifier: string; value: string; expiresAt: Date }>,
	emails: [] as Array<{ to: string; template: string; data: Record<string, unknown> }>,
	getSession: vi.fn(async () => ({ session: { id: "s2" } })),
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeaders: () => fake.headers }));
vi.mock("@/server/db/client", () => ({ db: {} }));
vi.mock("@/server/auth/sessions", () => ({
	liveSessions: async () => fake.sessions,
	revokeOwnSession: vi.fn(),
}));
vi.mock("@/server/email/send", () => ({
	sendEmail: async (email: { to: string; template: string; data: Record<string, unknown> }) => {
		fake.emails.push(email);
		return { id: "sent" };
	},
}));
vi.mock("@/server/auth/auth", () => ({
	authFeatures: { google: true, emailOtp: false },
	auth: {
		$context: Promise.resolve({
			internalAdapter: {
				createVerificationValue: async (value: { identifier: string; value: string; expiresAt: Date }) =>
					fake.verifications.push(value),
			},
		}),
		api: {
			getSession: fake.getSession,
			listUserAccounts: async () => fake.accounts,
			listPasskeys: async () => fake.passkeys,
		},
	},
	deliver: (sending: Promise<unknown>) => void sending,
	localizedUrl: (locale: string, path: string) =>
		`https://app.example.com${locale === "en" ? "" : `/${locale}`}${path}`,
}));

const account = await import("@/server/auth/account");
const { INVITE_LIFETIME_DAYS, sendInvitation } = await import("@/server/auth/invite");

beforeEach(() => {
	fake.verifications.length = 0;
	fake.emails.length = 0;
});

describe("the account", () => {
	it("lists the caller's sessions, the current one first, then the newest", async () => {
		fake.sessions = [
			{ id: "s1", createdAt: new Date("2026-11-01T00:00:00Z"), userAgent: "Firefox" },
			{ id: "s2", createdAt: new Date("2026-10-01T00:00:00Z"), userAgent: null },
			{ id: "s3", createdAt: new Date("2026-11-20T00:00:00Z"), userAgent: "Chrome" },
		];
		const { sessions, now } = await account.listSessions("u1");
		expect(sessions.map((session) => [session.id, session.current])).toEqual([
			["s2", true],
			["s3", false],
			["s1", false],
		]);
		expect(Date.parse(now)).not.toBeNaN();
		expect(fake.getSession).toHaveBeenCalledWith({ headers: fake.headers });
	});

	it("says how the caller signs in", async () => {
		fake.accounts = [
			{ id: "a1", providerId: "credential" },
			{ id: "a2", providerId: "google" },
		];
		const key = { publicKey: "key", credentialID: "credential", counter: 0, userId: "u1", transports: "internal" };
		fake.passkeys = [
			{
				...key,
				id: "p2",
				name: null,
				deviceType: "singleDevice",
				backedUp: false,
				aaguid: "08987058-cadc-4b81-b6e1-30de50dcbe96",
				createdAt: new Date("2026-11-20T00:00:00Z"),
			},
			{
				...key,
				id: "p1",
				name: "Laptop",
				deviceType: "multiDevice",
				backedUp: true,
				aaguid: "00000000-0000-0000-0000-000000000000",
				createdAt: new Date("2026-11-01T00:00:00Z"),
			},
		];
		expect(await account.security({ twoFactorEnabled: true }, false)).toEqual({
			hasPassword: true,
			google: { available: true, accountId: "a2" },
			twoFactorEnabled: true,
			twoFactorRequired: false,
			// Oldest first, without their keys; who made one only when its AAGUID says so.
			passkeys: [
				{ id: "p1", name: "Laptop", synced: true, provider: null, createdAt: "2026-11-01T00:00:00.000Z" },
				{ id: "p2", name: null, synced: false, provider: "Windows Hello", createdAt: "2026-11-20T00:00:00.000Z" },
			],
		});
		fake.passkeys = [];
		fake.accounts = [];
		expect(await account.security({ twoFactorEnabled: false }, true)).toMatchObject({
			hasPassword: false,
			google: { available: true, accountId: null },
			twoFactorRequired: true,
		});
		expect(account.features()).toEqual({ google: true, emailOtp: false });
	});
});

describe("sendInvitation", () => {
	it("stores a reset token that lasts three days, and emails a link in the invitee's language", async () => {
		const before = Date.now();
		await sendInvitation({ id: "u9", name: "Sita", email: "sita@example.com" }, { locale: "ne", inviter: "Admin" });
		const [stored] = fake.verifications;
		const token = stored?.identifier.replace("reset-password:", "") ?? "";
		expect(token).toMatch(/^[A-Za-z0-9]{32}$/);
		expect(stored?.value).toBe("u9");
		const lifetime = (stored?.expiresAt.getTime() ?? 0) - before;
		expect(Math.round(lifetime / 86_400_000)).toBe(INVITE_LIFETIME_DAYS);

		const [email] = fake.emails;
		expect(email).toMatchObject({ to: "sita@example.com", template: "invite" });
		expect(email?.data.url).toBe(`https://app.example.com/ne/reset-password?token=${token}&invite=1`);
		expect(email?.data).toMatchObject({ name: "Sita", inviter: "Admin", expiresInDays: 3 });
	});
});
