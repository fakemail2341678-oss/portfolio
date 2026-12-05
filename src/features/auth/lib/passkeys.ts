import { authClient } from "@/lib/auth-client";
import { m } from "@/paraglide/messages";
import { PASSKEY_NAME_MAX } from "../schema";
import { authErrorMessage } from "./errors";
import { describeUserAgent } from "./user-agent";

/*
 * Passkeys in the browser (decision 0374): Better Auth's passkey client runs the WebAuthn
 * ceremony, these give its answers the app's words. Each returns the localized failure, or
 * undefined when it worked.
 */

/** Whether this browser has WebAuthn at all (an old browser, or a page that isn't secure, has not). */
const passkeysSupported = () => typeof window !== "undefined" && typeof window.PublicKeyCredential === "function";

/** A name for a passkey left unnamed: this browser and system ("Chrome on Windows"). */
export const suggestedPasskeyName = (userAgent: string): string => {
	const { browser, os } = describeUserAgent(userAgent);
	if (browser && os) return m.account_session_on({ browser, os });
	return browser ?? os ?? m.account_passkeys_unnamed();
};

/** Signs in with one of the site's passkeys on this device, a phone nearby or a security key. */
export async function signInWithPasskey(): Promise<string | undefined> {
	if (!passkeysSupported()) return m.auth_error_passkey_unsupported();
	const { error } = await authClient.signIn.passkey();
	return error ? authErrorMessage(error) : undefined;
}

/** Adds a passkey to the signed-in account, named `name` or after this browser. */
export async function addPasskey(name: string): Promise<string | undefined> {
	if (!passkeysSupported()) return m.auth_error_passkey_unsupported();
	const chosen = name.trim() || suggestedPasskeyName(navigator.userAgent);
	const { error } = await authClient.passkey.addPasskey({ name: chosen.slice(0, PASSKEY_NAME_MAX) });
	return error ? authErrorMessage(error) : undefined;
}
