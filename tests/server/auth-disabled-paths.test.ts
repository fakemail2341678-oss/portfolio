import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { admin, anonymous, emailOTP, twoFactor } from "better-auth/plugins";
import { describe, expect, it } from "vitest";
import {
	DISABLED_ADMIN_PATHS,
	DISABLED_EMAIL_CODE_PATHS,
	DISABLED_GUEST_PATHS,
	DISABLED_PASSKEY_PATHS,
	DISABLED_UNUSED_PATHS,
} from "@/server/auth/disabled-paths";

describe("Better Auth admin endpoints", () => {
	it("are all disabled over HTTP (RBAC goes through src/functions/rbac.ts)", () => {
		const paths = Object.values(admin().endpoints).map((endpoint) => endpoint.path);
		expect(paths.length).toBeGreaterThan(0);
		expect([...paths].sort()).toEqual([...DISABLED_ADMIN_PATHS].sort());
	});
});

describe("Better Auth anonymous endpoints", () => {
	it("keep sign-in and disable the plugin's own deletion (decision 0185)", () => {
		const paths = Object.values(anonymous().endpoints).map((endpoint) => endpoint.path);
		expect(paths.sort()).toEqual(["/delete-anonymous-user", "/sign-in/anonymous"]);
		expect(DISABLED_GUEST_PATHS).toEqual(["/delete-anonymous-user"]);
	});
});

describe("Better Auth email-code endpoints", () => {
	it("keep sending a sign-in code and signing in with it, and disable the rest (decision 0354)", () => {
		const plugin = emailOTP({ sendVerificationOTP: async () => {} });
		const paths = Object.values(plugin.endpoints).flatMap((endpoint) => (endpoint.path ? [endpoint.path] : []));
		const kept = paths.filter((path) => !DISABLED_EMAIL_CODE_PATHS.includes(path));
		expect(kept.sort()).toEqual(["/email-otp/send-verification-otp", "/sign-in/email-otp"]);
		expect(DISABLED_EMAIL_CODE_PATHS.every((path) => paths.includes(path))).toBe(true);
	});
});

describe("Better Auth passkey endpoints", () => {
	it("keep signing in, adding and removing, and disable listing and renaming (decision 0374)", () => {
		const paths: string[] = Object.values(passkey().endpoints).map((endpoint) => endpoint.path);
		expect(paths.filter((path) => !DISABLED_PASSKEY_PATHS.includes(path)).sort()).toEqual([
			"/passkey/delete-passkey",
			"/passkey/generate-authenticate-options",
			"/passkey/generate-register-options",
			"/passkey/verify-authentication",
			"/passkey/verify-registration",
		]);
		expect(DISABLED_PASSKEY_PATHS.every((path) => paths.includes(path))).toBe(true);
	});
});

describe("Better Auth's endpoints over HTTP", () => {
	it("are only the ones the app uses: a new one is a decision (0355)", () => {
		const auth = betterAuth({
			baseURL: "http://localhost:3000",
			secret: "test-secret-that-is-at-least-32-characters-long",
			emailAndPassword: { enabled: true },
			plugins: [
				admin(),
				emailOTP({ sendVerificationOTP: async () => {} }),
				twoFactor(),
				anonymous(),
				passkey(),
				// The captcha, breach check and cookie plugins add no endpoints.
			],
		});
		const disabled = [
			...DISABLED_ADMIN_PATHS,
			...DISABLED_GUEST_PATHS,
			...DISABLED_EMAIL_CODE_PATHS,
			...DISABLED_PASSKEY_PATHS,
			...DISABLED_UNUSED_PATHS,
		];
		const paths = Object.values(auth.api).flatMap((endpoint) => {
			const path = "path" in endpoint ? endpoint.path : undefined;
			return typeof path === "string" ? [path] : [];
		});
		expect(disabled.filter((path) => !paths.includes(path))).toEqual([]);
		expect([...new Set(paths)].filter((path) => !disabled.includes(path)).sort()).toEqual([
			"/callback/:id",
			"/change-email",
			"/change-password",
			"/delete-user",
			"/email-otp/send-verification-otp",
			"/error",
			"/get-session",
			"/link-social",
			"/ok",
			"/passkey/delete-passkey",
			"/passkey/generate-authenticate-options",
			"/passkey/generate-register-options",
			"/passkey/verify-authentication",
			"/passkey/verify-registration",
			"/request-password-reset",
			"/reset-password",
			"/reset-password/:token",
			"/revoke-other-sessions",
			"/send-verification-email",
			"/sign-in/anonymous",
			"/sign-in/email",
			"/sign-in/email-otp",
			"/sign-in/social",
			"/sign-out",
			"/sign-up/email",
			"/two-factor/disable",
			"/two-factor/enable",
			"/two-factor/generate-backup-codes",
			"/two-factor/get-totp-uri",
			"/two-factor/verify-backup-code",
			"/two-factor/verify-totp",
			"/unlink-account",
			"/update-user",
			"/verify-email",
		]);
	});
});
