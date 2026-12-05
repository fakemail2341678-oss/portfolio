import { z } from "zod";
import { isoDateTime } from "@/lib/crud/schema";

/** One of the signed-in user's sessions, by id (the account page's "Sign out" on a device). */
export const sessionIdSchema = z.object({ id: z.string().min(1).max(100) });

/** A password for an account that has none yet (signed up with Google). Better Auth checks the length again. */
export const setPasswordSchema = z.object({ newPassword: z.string().min(8).max(128) });

/** A session as the account page sees it. No token: tokens never leave the server. */
export type AccountSession = {
	id: string;
	current: boolean;
	createdAt: string;
	userAgent: string | null;
};

/**
 * One of the signed-in user's passkeys as the account page lists it (decision 0374): never its
 * public key or credential id. `synced`: a password manager or the platform's keychain holds it
 * (WebAuthn's "multiDevice"), so it is on the person's other devices too. `provider`: who made
 * it, when its authenticator says so (Better Auth's short list of AAGUIDs).
 */
export const accountPasskeySchema = z.object({
	id: z.string(),
	name: z.string().nullable(),
	synced: z.boolean(),
	provider: z.string().nullable(),
	createdAt: isoDateTime().nullable(),
});
export type AccountPasskey = z.output<typeof accountPasskeySchema>;

/** The longest passkey name the account page takes. */
export const PASSKEY_NAME_MAX = 60;

/** How the signed-in user can sign in, for the account page's security sections. */
export type AccountSecurity = {
	hasPassword: boolean;
	/** `accountId`: the linked Google account's row id (what unlinking takes), or null. */
	google: { available: boolean; accountId: string | null };
	twoFactorEnabled: boolean;
	/** AUTH_REQUIRE_ADMIN_2FA applies to this user and two-factor is still off. */
	twoFactorRequired: boolean;
	/** Oldest first. */
	passkeys: AccountPasskey[];
};
