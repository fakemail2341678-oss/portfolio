import "@tanstack/react-start/server-only";
import { APIError, type createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { deleteSessionCookie } from "better-auth/cookies";
import { sameSitePath } from "@/lib/http/redirect";
import { GUEST_SIGN_IN_PATH, isGuestRefusedPath, isOwnerOnlyPath } from "./policy";

/** The context Better Auth passes to an `after` hook. */
export type AfterHookContext = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/** The context Better Auth passes to a `before` hook (the same shape). */
export type BeforeHookContext = AfterHookContext;

/** True for a user row with two-factor turned on (the plugin adds the field). */
export const hasTwoFactor = (user: object) => "twoFactorEnabled" in user && user.twoFactorEnabled === true;

/** True for a path of the email-code plugin, whichever of its endpoints. */
const isEmailCodePath = (path: string) => path === "/sign-in/email-otp" || path.startsWith("/email-otp/");

/**
 * Better Auth's second factor only guards password sign-in. An emailed code would
 * get around it, so a session that any email-code endpoint starts for an account
 * with two-factor on is undone and refused: the session is deleted and the cookie
 * cleared (decisions.md 0126, 0354). It runs after the code was checked, so only
 * someone holding a valid code learns that the account uses two-factor.
 */
export async function refuseEmailCodeWithTwoFactor(ctx: AfterHookContext): Promise<void> {
	if (!isEmailCodePath(ctx.path)) return;
	const created = ctx.context.newSession;
	if (!created || !hasTwoFactor(created.user)) return;
	await ctx.context.internalAdapter.deleteSession(created.session.token);
	ctx.context.setNewSession(null);
	deleteSessionCookie(ctx);
	throw new APIError("FORBIDDEN", {
		code: "TWO_FACTOR_USE_PASSWORD",
		message: "This account uses two-factor authentication: sign in with the password",
	});
}

/**
 * The app sends one kind of email code, the sign-in code (decision 0354): the
 * plugin's other kinds belong to endpoints that are turned off, so asking for one
 * would only send a useless email.
 */
export function refuseOtherEmailCodes(ctx: BeforeHookContext): void {
	if (ctx.path !== "/email-otp/send-verification-otp") return;
	const body: unknown = ctx.body;
	const type = typeof body === "object" && body !== null && "type" in body ? body.type : undefined;
	if (type === "sign-in") return;
	throw new APIError("BAD_REQUEST", { code: "SIGN_IN_CODES_ONLY", message: "Only sign-in codes are sent" });
}

/** The fields, in a body or a query, that Better Auth redirects to or puts in an emailed link. */
const CALLBACK_FIELDS = ["callbackURL", "redirectTo", "errorCallbackURL", "newUserCallbackURL"] as const;

/**
 * True when a callback stays on a site's own paths (decision 0354): a path must pass
 * `sameSitePath`, and an absolute URL's path and search must too. Better Auth checks an
 * absolute URL's origin against the trusted origins; this adds what that check lets
 * through, a path that a later redirect could read as another host.
 */
function isSafeCallback(value: string): boolean {
	if (value.startsWith("/")) return sameSitePath(value) !== null;
	if (!URL.canParse(value)) return false;
	const rest = value.slice(new URL(value).origin.length);
	return rest === "" || sameSitePath(rest) !== null;
}

/** The callback values of a request's body and query that are strings. */
function callbacksOf(ctx: BeforeHookContext): string[] {
	const sources: unknown[] = [ctx.body, ctx.query];
	return sources.flatMap((source) =>
		typeof source === "object" && source !== null
			? CALLBACK_FIELDS.flatMap((field) => {
					const value: unknown = field in source ? source[field as keyof typeof source] : undefined;
					return typeof value === "string" ? [value] : [];
				})
			: [],
	);
}

/**
 * Refuses a request whose callback, redirect target or link destination could leave
 * the site (decision 0354): the reset and verification links carry it, and the token
 * would go with it.
 */
export function refuseUnsafeCallbacks(ctx: BeforeHookContext): void {
	if (callbacksOf(ctx).every(isSafeCallback)) return;
	throw new APIError("BAD_REQUEST", { code: "UNSAFE_CALLBACK", message: "The return address must be on this site" });
}

/**
 * `/get-session`'s answer without the session's token (decision 0355): the browser keeps
 * it in an HttpOnly cookie and needs no copy, and a script that could read the answer (an
 * injected one) could use the token from anywhere. Server code reads sessions through the
 * same endpoint, and needs only their ids.
 */
export function hideSessionToken(ctx: AfterHookContext) {
	if (ctx.path !== "/get-session") return;
	const returned: unknown = ctx.context.returned;
	if (typeof returned !== "object" || returned === null || !("session" in returned)) return;
	const { session } = returned;
	if (typeof session !== "object" || session === null || !("token" in session)) return;
	const { token: _token, ...rest } = session;
	return ctx.json({ ...returned, session: rest });
}

/**
 * Refuses account changes (password, email, two-factor, linked accounts, other
 * sessions, deletion) from an impersonated session (decisions.md 0134). Only
 * those paths look the session up, so other requests pay nothing.
 */
export async function refuseOwnerOnlyWhileImpersonating(ctx: BeforeHookContext): Promise<void> {
	if (!isOwnerOnlyPath(ctx.path)) return;
	const current = await getSessionFromCtx(ctx);
	if (!current?.session.impersonatedBy) return;
	throw new APIError("FORBIDDEN", {
		code: "IMPERSONATING",
		message: "Account changes aren't allowed while impersonating",
	});
}

/** True for a guest's user row (the anonymous plugin adds the field, decision 0185). */
export const isGuestUser = (user: object) => "isAnonymous" in user && user.isAnonymous === true;

/**
 * Guest sessions (decision 0185) can't change an account (email, password, two-factor,
 * linked accounts, sessions, deletion): they have none to change, and they sign up
 * instead. A guest session also starts only from no session at all: the plugin refuses
 * a guest starting another one, this refuses someone signed in (it would replace
 * their session with a guest's). Only those paths look the session up.
 */
export async function refuseGuestPaths(ctx: BeforeHookContext): Promise<void> {
	const guestStart = ctx.path === GUEST_SIGN_IN_PATH;
	if (!guestStart && !isGuestRefusedPath(ctx.path)) return;
	const current = await getSessionFromCtx(ctx, { disableRefresh: true });
	if (guestStart && current && !isGuestUser(current.user)) {
		throw new APIError("BAD_REQUEST", { code: "ALREADY_SIGNED_IN", message: "Already signed in" });
	}
	if (!guestStart && current && isGuestUser(current.user)) {
		throw new APIError("FORBIDDEN", {
			code: "GUEST_ACCOUNT",
			message: "Guests can't change an account: sign up first",
		});
	}
}
