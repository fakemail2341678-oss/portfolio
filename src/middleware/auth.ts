import { createMiddleware } from "@tanstack/react-start";
import type { Permission } from "@/features/rbac/lib/permissions";
import { AppError, ruleError } from "@/lib/errors";
import type { Session } from "@/lib/session";
import { canEnterAdmin, hasAll } from "@/lib/session";
import { m } from "@/paraglide/messages";

/**
 * Adds `context.session` (Session | null): the signed-in user from Better Auth,
 * with their permissions from the database, resolved once per request (0153).
 * Does not reject anonymous calls.
 *
 * The session module is imported inside `.server()`, which the client build
 * strips: this file reaches the browser through server-function modules, and
 * src/server/** must never follow it there (import protection).
 */
// learn:start session
export const withSession = createMiddleware({ type: "function" }).server(async ({ next }) => {
	const { getServerSession } = await import("@/server/auth/session");
	const session: Session | null = await getServerSession();
	return next({ context: { session } });
});
// learn:end session

/**
 * Rejects anonymous calls and guests (decision 0185) with UNAUTHORIZED; adds `context.user`,
 * `context.permissions`, `context.twoFactorRequired` (admin permissions held back until
 * 2FA is on, 0126) and `context.impersonatedBy` (the admin behind an impersonated
 * session, or null; 0134). Everything about an account (its sessions, data export,
 * password, two-factor) and every admin function goes through it, so a guest reaches
 * none of them; the apps use `requireAppsUser`.
 */
// learn:start user
export const requireUser = createMiddleware({ type: "function" })
	.middleware([withSession])
	.server(async ({ next, context }) => {
		if (!context.session || context.session.isAnonymous) {
			// A session cookie that names no session: it ended (decision 0308). A guest has a session.
			const { sentSessionCookie } = await import("@/server/auth/session");
			const ended = !context.session && sentSessionCookie();
			throw new AppError("UNAUTHORIZED", "Authentication required", ended ? { reason: "session-ended" } : {});
		}
		return next({
			context: {
				user: context.session.user,
				permissions: context.session.permissions,
				twoFactorRequired: context.session.twoFactorRequired === true,
				impersonatedBy: context.session.impersonatedBy ?? null,
			},
		});
	});
// learn:end user

/**
 * For changes only the account's owner may make (password, signing out devices):
 * refused with FORBIDDEN in an impersonated session. Better Auth's own account
 * endpoints are refused the same way by a hook (src/server/auth/hooks.ts).
 */
export const requireAccountOwner = createMiddleware({ type: "function" })
	.middleware([requireUser])
	.server(({ next, context }) => {
		if (context.impersonatedBy) {
			throw ruleError("FORBIDDEN", "Account change while impersonating", m.auth_error_impersonating());
		}
		return next();
	});

/**
 * Rejects calls from users missing ANY of `required` with FORBIDDEN (anonymous:
 * UNAUTHORIZED). Runs on the server for every call, so roles changed a moment
 * ago apply at once and nothing in the UI can bypass it. A refusal writes one
 * `authz.denied` log line (decision 0443): the UI hides what a user can't do, so
 * a run of them is a stale page, a missing `<Can>` or someone probing. It is a
 * log line, not an audit row: nothing changed.
 *
 *   createServerFn({ method: "POST" }).middleware([requirePermission("test-crud:delete")])
 */
// learn:start permission
export const requirePermission = (...required: [Permission, ...Permission[]]) =>
	createMiddleware({ type: "function" })
		.middleware([requireUser])
		.server(async ({ next, context }) => {
			if (!hasAll(context.permissions, required)) {
				await refuse(context, {
					required,
					missing: required.filter((permission) => !context.permissions.includes(permission)),
				});
			}
			return next();
		});
// learn:end permission

/**
 * Rejects calls from users holding NONE of `anyOf` (FORBIDDEN; anonymous: UNAUTHORIZED).
 * For an own-records scope (decision 0444): `requireAnyPermission("test-crud:update",
 * "test-crud:update-own")` lets both in, and the service then refuses a record that
 * isn't the caller's when they hold only the `-own` one (`assertOwnRecords`).
 */
// learn:start any
export const requireAnyPermission = (...anyOf: [Permission, Permission, ...Permission[]]) =>
	createMiddleware({ type: "function" })
		.middleware([requireUser])
		.server(async ({ next, context }) => {
			if (!anyOf.some((permission) => context.permissions.includes(permission))) {
				await refuse(context, { requiredAny: anyOf });
			}
			return next();
		});
// learn:end any

/** The refusal of both: one `authz.denied` line (decision 0443), then FORBIDDEN. */
async function refuse(
	context: { twoFactorRequired: boolean; impersonatedBy: string | null },
	fields: { required: Permission[]; missing: Permission[] } | { requiredAny: Permission[] },
): Promise<never> {
	const { log } = await import("@/server/log");
	log("warn", "authz.denied", {
		...fields,
		...(context.twoFactorRequired ? { twoFactorRequired: true } : {}),
		...(context.impersonatedBy ? { impersonatedBy: context.impersonatedBy } : {}),
	});
	const named = "required" in fields ? fields.required.join(", ") : `one of ${fields.requiredAny.join(", ")}`;
	throw new AppError("FORBIDDEN", `Missing permission: ${named}`);
}

/**
 * The admin area's gate: any admin permission is enough (pages and functions check
 * their own). A user who must set up two-factor first gets FORBIDDEN with the
 * "two-factor-required" reason, which the _admin layout turns into a redirect.
 */
export const requireAdminAccess = createMiddleware({ type: "function" })
	.middleware([requireUser])
	.server(({ next, context }) => {
		if (context.twoFactorRequired) {
			throw new AppError("FORBIDDEN", "Two-factor authentication required", { reason: "two-factor-required" });
		}
		if (!canEnterAdmin(context.permissions)) throw new AppError("FORBIDDEN", "No admin permissions");
		return next();
	});
