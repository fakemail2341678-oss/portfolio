import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { createAuthMiddleware } from "better-auth/api";
import { admin, emailOTP, haveIBeenPwned, twoFactor } from "better-auth/plugins";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DISABLED_EMAIL_CODE_PATHS, DISABLED_UNUSED_PATHS } from "@/server/auth/disabled-paths";
import {
	hideSessionToken,
	refuseEmailCodeWithTwoFactor,
	refuseOtherEmailCodes,
	refuseOwnerOnlyWhileImpersonating,
	refuseUnsafeCallbacks,
} from "@/server/auth/hooks";
import { BREACHED_PASSWORD_PATHS, isOwnerOnlyPath, mustSetUpTwoFactor } from "@/server/auth/policy";

/**
 * The parts of src/server/auth/auth.ts that change what Better Auth allows, run
 * against a real Better Auth instance (in-memory database): the breached-password
 * paths, the email-code guard for accounts with two-factor on, and the account
 * endpoints an impersonated session can't use.
 */
const sha1Hex = async (value: string) => {
	const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(value));
	return Buffer.from(digest).toString("hex").toUpperCase();
};

function createAuth() {
	const tables: Record<string, Array<Record<string, unknown>>> = {
		user: [],
		session: [],
		rateLimit: [],
		account: [],
		verification: [],
		twoFactor: [],
	};
	const codes = new Map<string, string>();
	const resetLinks = new Map<string, string>();
	const auth = betterAuth({
		baseURL: "http://localhost:3000",
		secret: "test-secret-that-is-at-least-32-characters-long",
		database: memoryAdapter(tables),
		emailAndPassword: {
			enabled: true,
			sendResetPassword: async ({ user, url }) => {
				resetLinks.set(user.email, url);
			},
		},
		emailVerification: { autoSignInAfterVerification: true },
		verification: { storeIdentifier: "hashed" },
		disabledPaths: [...DISABLED_EMAIL_CODE_PATHS, ...DISABLED_UNUSED_PATHS],
		rateLimit: { enabled: false },
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				await refuseOwnerOnlyWhileImpersonating(ctx);
				refuseOtherEmailCodes(ctx);
				refuseUnsafeCallbacks(ctx);
			}),
			after: createAuthMiddleware(async (ctx) => {
				await refuseEmailCodeWithTwoFactor(ctx);
				return hideSessionToken(ctx);
			}),
		},
		plugins: [
			admin({ defaultRole: "user", adminRoles: ["admin"] }),
			emailOTP({
				disableSignUp: true,
				storeOTP: "encrypted",
				sendVerificationOTP: async ({ email, otp }) => {
					codes.set(email, otp);
				},
			}),
			twoFactor(),
			haveIBeenPwned({ paths: [...BREACHED_PASSWORD_PATHS] }),
		],
	});
	return { auth, tables, codes, resetLinks };
}

/** A request to the instance over HTTP, as a browser on the site would send it. */
const send = (auth: ReturnType<typeof createAuth>["auth"], path: string, body?: object) =>
	auth.handler(
		new Request(`http://localhost:3000/api/auth${path}`, {
			method: body ? "POST" : "GET",
			headers: { "content-type": "application/json", origin: "http://localhost:3000" },
			...(body ? { body: JSON.stringify(body) } : {}),
		}),
	);

/** Pretends to be the Have I Been Pwned range API, listing `breached` as found. */
const stubPwnedPasswords = async (breached: string) => {
	const hash = await sha1Hex(breached);
	return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = String(input instanceof Request ? input.url : input);
		const body = url.endsWith(hash.slice(0, 5)) ? `${hash.slice(5)}:42\r\n0000000000000000000000000000000000A:1` : "";
		return new Response(body, { status: 200 });
	});
};

const codeOf = async (promise: Promise<unknown>) => {
	try {
		await promise;
		return "resolved";
	} catch (error) {
		return (error as { body?: { code?: string } }).body?.code ?? "unknown";
	}
};

afterEach(() => vi.restoreAllMocks());

describe("breached passwords", () => {
	it("refuses a password from the breach corpus on sign-up, and allows others", async () => {
		const fetchSpy = await stubPwnedPasswords("password123");
		const { auth } = createAuth();
		expect(
			await codeOf(auth.api.signUpEmail({ body: { name: "A", email: "a@example.com", password: "password123" } })),
		).toBe("PASSWORD_COMPROMISED");
		expect(
			await codeOf(
				auth.api.signUpEmail({ body: { name: "A", email: "a@example.com", password: "a-long-unique-phrase-9" } }),
			),
		).toBe("resolved");
		// Only the first five characters of the hash leave the server.
		const urls = fetchSpy.mock.calls.map(([input]) => String(input));
		expect(urls.every((url) => /\/range\/[0-9A-F]{5}$/.test(url))).toBe(true);
	});
});

describe("email-code sign-in with two-factor on", () => {
	it("is refused and leaves no session; without two-factor it signs in", async () => {
		await stubPwnedPasswords("never-used");
		const { auth, tables, codes } = createAuth();
		for (const email of ["plain@example.com", "secure@example.com"]) {
			await auth.api.signUpEmail({ body: { name: "U", email, password: "a-long-unique-phrase-9" } });
		}
		for (const row of tables.user ?? []) {
			row.emailVerified = true;
			row.twoFactorEnabled = row.email === "secure@example.com";
		}

		const signInWithCode = async (email: string) => {
			await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
			return auth.api.signInEmailOTP({ body: { email, otp: codes.get(email) ?? "" } });
		};

		expect(await codeOf(signInWithCode("plain@example.com"))).toBe("resolved");
		const sessionsBefore = tables.session?.length ?? 0;
		expect(await codeOf(signInWithCode("secure@example.com"))).toBe("TWO_FACTOR_USE_PASSWORD");
		expect(tables.session?.length).toBe(sessionsBefore);
	});
});

describe("email codes other than sign-in (decision 0354)", () => {
	const secureUser = async () => {
		await stubPwnedPasswords("never-used");
		const { auth, tables, codes } = createAuth();
		await auth.api.signUpEmail({
			body: { name: "U", email: "secure@example.com", password: "a-long-unique-phrase-9" },
		});
		for (const row of tables.user ?? []) {
			row.emailVerified = true;
			row.twoFactorEnabled = true;
		}
		return { auth, tables, codes };
	};
	it("are not sent: only a sign-in code is", async () => {
		const { auth, codes } = await secureUser();
		for (const type of ["email-verification", "forget-password"] as const) {
			expect(await codeOf(auth.api.sendVerificationOTP({ body: { email: "secure@example.com", type } }))).toBe(
				"SIGN_IN_CODES_ONLY",
			);
		}
		expect(codes.size).toBe(0);
	});

	it("can't be redeemed over HTTP: every other email-code endpoint is off", async () => {
		const { auth } = await secureUser();
		for (const path of DISABLED_EMAIL_CODE_PATHS) {
			const response = await send(auth, path, { email: "secure@example.com", otp: "000000" });
			expect(response.status, path).toBe(404);
		}
	});

	it("start no session for an account with two-factor on, whichever endpoint redeems them", async () => {
		const { auth, tables } = await secureUser();
		const otp = await auth.api.createVerificationOTP({
			body: { email: "secure@example.com", type: "email-verification" },
		});
		const sessionsBefore = tables.session?.length ?? 0;
		expect(await codeOf(auth.api.verifyEmailOTP({ body: { email: "secure@example.com", otp } }))).toBe(
			"TWO_FACTOR_USE_PASSWORD",
		);
		expect(tables.session?.length).toBe(sessionsBefore);
	});
});

describe("callbacks that could leave the site (decision 0354)", () => {
	const UNSAFE = ["/.//evil.example", "/..//evil.example", "/\t/evil.example", "http://localhost:3000//evil.example"];

	const userWithResetLink = async () => {
		await stubPwnedPasswords("never-used");
		const made = createAuth();
		await made.auth.api.signUpEmail({
			body: { name: "U", email: "user@example.com", password: "a-long-unique-phrase-9" },
		});
		const asked = await send(made.auth, "/request-password-reset", {
			email: "user@example.com",
			redirectTo: "/reset-password",
		});
		expect(asked.status).toBe(200);
		const link = made.resetLinks.get("user@example.com");
		if (!link) throw new Error("no reset link was sent");
		return { ...made, link: new URL(link) };
	};

	it.each(UNSAFE)("are refused when a reset is asked for (redirectTo %s)", async (redirectTo) => {
		const { auth, resetLinks } = await userWithResetLink();
		resetLinks.clear();
		const response = await send(auth, "/request-password-reset", { email: "user@example.com", redirectTo });
		expect(response.status).toBe(400);
		expect(((await response.json()) as { code?: string }).code).toBe("UNSAFE_CALLBACK");
		expect(resetLinks.size).toBe(0);
	});

	it.each(UNSAFE)("are refused when a reset link is opened with one (callbackURL %s)", async (callbackURL) => {
		const { auth, link } = await userWithResetLink();
		link.searchParams.set("callbackURL", callbackURL);
		const response = await send(auth, `${link.pathname.replace("/api/auth", "")}${link.search}`);
		expect(response.status).toBe(400);
		expect(response.headers.get("location")).toBeNull();
	});

	it("leave a same-site link alone: it redirects with the token to the page", async () => {
		const { auth, link } = await userWithResetLink();
		const response = await send(auth, `${link.pathname.replace("/api/auth", "")}${link.search}`);
		expect(response.status).toBe(302);
		const location = new URL(response.headers.get("location") ?? "", "http://localhost:3000");
		expect([location.origin, location.pathname]).toEqual(["http://localhost:3000", "/reset-password"]);
		expect(location.searchParams.get("token")).toBeTruthy();
	});
});

describe("tokens at rest (decision 0355)", () => {
	it("are no use to someone who reads the table, and work for whoever got the email", async () => {
		await stubPwnedPasswords("never-used");
		const { auth, tables, codes, resetLinks } = createAuth();
		const email = "user@example.com";
		await auth.api.signUpEmail({ body: { name: "U", email, password: "a-long-unique-phrase-9" } });
		await auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } });
		await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
		const token = /reset-password\/([^?]+)/.exec(resetLinks.get(email) ?? "")?.[1] ?? "";
		const otp = codes.get(email) ?? "";
		expect(token).toMatch(/^\w{24,}$/);
		expect(otp).toMatch(/^\d{6}$/);
		const stored = JSON.stringify(tables.verification);
		for (const secret of [token, otp, email]) expect(stored).not.toContain(secret);
		// What is stored can't be used as a token either.
		const identifiers = (tables.verification ?? []).map((row) => String(row.identifier));
		for (const identifier of identifiers) {
			const body = { newPassword: "a-new-long-phrase-11", token: identifier };
			expect(await codeOf(auth.api.resetPassword({ body }))).toBe("INVALID_TOKEN");
		}
		expect(await codeOf(auth.api.resetPassword({ body: { newPassword: "a-new-long-phrase-11", token } }))).toBe(
			"resolved",
		);
	});

	it("a session's own token never reaches the browser (decision 0355)", async () => {
		await stubPwnedPasswords("never-used");
		const { auth, tables } = createAuth();
		const password = "a-long-unique-phrase-9";
		await auth.api.signUpEmail({ body: { name: "U", email: "user@example.com", password } });
		const signedIn = await send(auth, "/sign-in/email", { email: "user@example.com", password });
		const cookie = signedIn.headers
			.getSetCookie()
			.map((part) => part.split(";")[0])
			.join("; ");
		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/get-session", { headers: { cookie } }),
		);
		const body = (await response.json()) as { session?: Record<string, unknown>; user?: { email?: string } };
		expect(body.user?.email).toBe("user@example.com");
		expect(body.session?.id).toBeTruthy();
		expect(body.session).not.toHaveProperty("token");
		const token = String(tables.session?.[0]?.token);
		expect(JSON.stringify(body)).not.toContain(token);
	});

	it("endpoints no page calls answer 404", async () => {
		const { auth } = createAuth();
		for (const path of DISABLED_UNUSED_PATHS) {
			expect((await send(auth, path, {})).status, path).toBe(404);
		}
	});
});

describe("mustSetUpTwoFactor (AUTH_REQUIRE_ADMIN_2FA)", () => {
	it("applies only when required, to users with an admin permission and no second factor", () => {
		const admin = ["users:read"];
		expect(mustSetUpTwoFactor({ required: true, permissions: admin, twoFactorEnabled: false })).toBe(true);
		expect(mustSetUpTwoFactor({ required: true, permissions: admin, twoFactorEnabled: true })).toBe(false);
		expect(mustSetUpTwoFactor({ required: true, permissions: [], twoFactorEnabled: false })).toBe(false);
		expect(mustSetUpTwoFactor({ required: false, permissions: admin, twoFactorEnabled: false })).toBe(false);
	});
});

/** The `cookie` request header that sends back what a response set (the last value per name; cleared ones dropped). */
const cookiesFrom = (headers: Headers) => {
	const jar = new Map(
		headers.getSetCookie().map((cookie) => (cookie.split(";")[0] ?? "").split(/=(.*)/s) as [string, string]),
	);
	const sent = [...jar].filter(([, value]) => value !== "").map(([name, value]) => `${name}=${value}`);
	return new Headers({ cookie: sent.join("; ") });
};

describe("account changes from an impersonated session (decision 0134)", () => {
	it("are refused; the owner's own session still makes them", async () => {
		await stubPwnedPasswords("never-used");
		const { auth, tables } = createAuth();
		const password = "a-long-unique-phrase-9";
		for (const email of ["admin@example.com", "user@example.com"]) {
			await auth.api.signUpEmail({ body: { name: "U", email, password } });
		}
		for (const row of tables.user ?? []) row.role = row.email === "admin@example.com" ? "admin" : "user";
		const signIn = async (email: string) =>
			cookiesFrom((await auth.api.signInEmail({ body: { email, password }, returnHeaders: true })).headers);
		const target = tables.user?.find((row) => row.email === "user@example.com")?.id as string;

		const impersonated = cookiesFrom(
			(
				await auth.api.impersonateUser({
					body: { userId: target },
					headers: await signIn("admin@example.com"),
					returnHeaders: true,
				})
			).headers,
		);
		const changePassword = (headers: Headers) =>
			auth.api.changePassword({ body: { currentPassword: password, newPassword: "another-long-phrase-7" }, headers });
		expect(await codeOf(changePassword(impersonated))).toBe("IMPERSONATING");
		expect(await codeOf(auth.api.revokeOtherSessions({ headers: impersonated }))).toBe("IMPERSONATING");
		// Reading is fine.
		expect(await codeOf(auth.api.getSession({ headers: impersonated }))).toBe("resolved");
		expect(await codeOf(changePassword(await signIn("user@example.com")))).toBe("resolved");
	});

	it("covers the account endpoints, by exact path or prefix", () => {
		for (const path of [
			"/change-password",
			"/delete-user",
			"/delete-user/callback",
			"/two-factor/disable",
			"/passkey/generate-register-options",
			"/passkey/verify-registration",
			"/passkey/delete-passkey",
		]) {
			expect(isOwnerOnlyPath(path), path).toBe(true);
		}
		// Signing in with a passkey replaces the session; it changes no account (0374).
		for (const path of [
			"/get-session",
			"/sign-out",
			"/change-passwords",
			"/list-sessions",
			"/passkey/generate-authenticate-options",
			"/passkey/verify-authentication",
		]) {
			expect(isOwnerOnlyPath(path), path).toBe(false);
		}
	});
});
