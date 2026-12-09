import { AppError } from "@/lib/errors";
import type { Session } from "@/lib/session";
import { hasAll } from "@/lib/session";
import { setErrorStatus } from "@/lib/start/http-status";
import type { Permission } from "./permissions";

/**
 * A route's permission gate, for `beforeLoad`. Signed-in users without the
 * permission get the localized FORBIDDEN page with a real 403 during SSR.
 * (The admin layout has already turned anonymous visitors away.) Kept apart from
 * ./can.tsx: it uses Start's isomorphic status helper, which only route modules
 * (compiled by the Start plugin) may import.
 *
 *   beforeLoad: ({ context }) => assertRoutePermission(context.session, "users:read"),
 */
export async function assertRoutePermission(session: Session | null, ...required: Permission[]) {
	if (session && hasAll(session.permissions, required)) return;
	const error = new AppError(session ? "FORBIDDEN" : "UNAUTHORIZED", `Missing permission: ${required.join(", ")}`);
	await setErrorStatus(error);
	throw error;
}

/**
 * The same gate for a page any one of `anyOf` opens: an own-records scope's edit page
 * (decision 0444), whose loader then refuses a record that isn't the user's (`loadEditableOr403`).
 *
 *   beforeLoad: ({ context }) => assertRouteAnyPermission(context.session, "test-crud:update", "test-crud:update-own"),
 */
export async function assertRouteAnyPermission(session: Session | null, ...anyOf: [Permission, ...Permission[]]) {
	if (session && anyOf.some((permission) => session.permissions.includes(permission))) return;
	const error = new AppError(session ? "FORBIDDEN" : "UNAUTHORIZED", `Missing permission: one of ${anyOf.join(", ")}`);
	await setErrorStatus(error);
	throw error;
}
