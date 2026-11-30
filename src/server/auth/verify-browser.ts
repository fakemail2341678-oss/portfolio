import "@tanstack/react-start/server-only";
import { isAPIError } from "better-auth/api";
import { expireCookie, setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
import type { AfterHookContext } from "./hooks";

/**
 * Signing in when an emailed verification link opens, only in the browser that asked for
 * the link (decision 0354). Better Auth's own `autoSignInAfterVerification` signs in
 * whichever browser opens it, so a link to someone else's account, opened in this
 * browser, would replace this browser's session with theirs, and move a guest's data to
 * them. So that option is off, and these hooks do it instead:
 *
 * - `bindVerifyingBrowser` marks the browser that proved the password for an address
 *   (signing up, or signing in before it was verified, which sends a fresh link) with a
 *   signed cookie naming the address, for as long as the link lasts.
 * - `signInVerifyingBrowser` signs that browser in once its link verified the address.
 *   Any other browser gets the address verified and no session: the page asks it to log in.
 *
 * Both run as `after` hooks, before the anonymous plugin's: a guest who signs up keeps
 * their data, because the plugin sees the session made here.
 */

/** The cookie's name (Better Auth adds its prefix, and `__Secure-` over https). */
const COOKIE = "verify_browser";

/** The fields of a verification token this needs; its signature Better Auth already checked. */
const tokenSchema = z.object({ email: z.string(), updateTo: z.string().optional() });

/** The address in a body, lowercased as Better Auth stores it. */
const emailOf = (body: unknown): string | null =>
	typeof body === "object" && body !== null && "email" in body && typeof body.email === "string"
		? body.email.toLowerCase()
		: null;

/** The request's verification token, decoded, or null. */
function tokenOf(query: unknown): z.infer<typeof tokenSchema> | null {
	if (typeof query !== "object" || query === null || !("token" in query) || typeof query.token !== "string")
		return null;
	const payload = query.token.split(".")[1];
	if (!payload) return null;
	try {
		const parsed = tokenSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
		return parsed.success ? parsed.data : null;
	} catch {
		// Not a JWT: Better Auth refused it too.
		return null;
	}
}

/** True when Better Auth answered the link without an error: a redirect with no `error`, or `status: true`. */
function verified(returned: unknown): boolean {
	if (isAPIError(returned)) {
		const location = returned.statusCode === 302 ? new Headers(returned.headers).get("location") : null;
		return Boolean(location) && !new URL(location ?? "", "http://link.invalid").searchParams.has("error");
	}
	return typeof returned === "object" && returned !== null && "status" in returned && returned.status === true;
}

/** True when a sign-in was refused only because the address isn't verified: the password was right. */
const refusedUnverified = (returned: unknown) =>
	isAPIError(returned) && (returned.body as { code?: unknown } | undefined)?.code === "EMAIL_NOT_VERIFIED";

/**
 * After `/sign-up/email`, and a `/sign-in/email` refused only for an unverified address:
 * marks this browser as the one that asked for the link.
 */
export async function bindVerifyingBrowser(ctx: AfterHookContext, lifetimeSeconds: number): Promise<void> {
	const signedUp = ctx.path === "/sign-up/email" && !isAPIError(ctx.context.returned);
	const unverified = ctx.path === "/sign-in/email" && refusedUnverified(ctx.context.returned);
	const email = emailOf(ctx.body);
	if ((!signedUp && !unverified) || !email) return;
	const cookie = ctx.context.createAuthCookie(COOKIE, { maxAge: lifetimeSeconds });
	await ctx.setSignedCookie(cookie.name, email, ctx.context.secret, cookie.attributes);
}

/**
 * After `/verify-email`: when the link verified an address and this browser is the one
 * that asked for it, signs it in to that account. A link that changes an address signs
 * no one in.
 */
export async function signInVerifyingBrowser(ctx: AfterHookContext): Promise<void> {
	if (ctx.path !== "/verify-email" || !verified(ctx.context.returned)) return;
	const token = tokenOf(ctx.query);
	if (!token || token.updateTo) return;
	const cookie = ctx.context.createAuthCookie(COOKIE);
	const bound = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
	if (!bound || bound !== token.email.toLowerCase()) return;
	expireCookie(ctx, cookie);
	const found = await ctx.context.internalAdapter.findUserByEmail(bound);
	if (!found?.user.emailVerified) return;
	const session = await ctx.context.internalAdapter.createSession(found.user.id);
	await setSessionCookie(ctx, { session, user: found.user });
}
