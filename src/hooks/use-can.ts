import type { ReactNode } from "react";
// biome-ignore lint/style/noRestrictedImports: a type only, erased at build: the standard allows it, the lint rule cannot tell
import type { Permission } from "@/features/rbac/lib/permissions";
import { allowsSome, type RecordAccess, type RecordScopes } from "@/lib/crud/access";
import { hasAll } from "@/lib/session";
import { useSession } from "./use-session";

/**
 * Permissions in the UI. These only decide what to SHOW: every server function
 * checks its own permission (requirePermission), so hiding a button is a
 * courtesy, never the protection.
 */

/** The signed-in user's permissions (from the session, loaded with every SSR request). */
export function usePermissions(): ReadonlyArray<Permission> {
	const data = useSession();
	return data?.permissions ?? [];
}

/** True when the user holds every one of `required`. */
export const useCan = (...required: Permission[]) => hasAll(usePermissions(), required);

/** True when the user holds at least one of `anyOf` (none named: false): what an own-records scope offers (decision 0444). */
export const useCanAny = (...anyOf: Permission[]) => {
	const permissions = usePermissions();
	return anyOf.some((permission) => permissions.includes(permission));
};

/**
 * What the user may do to a record they create now: an optimistic row's `canEdit` and
 * `canDelete` until the server's arrives (`all` or `own` of each scope, decision 0444).
 */
export function useOwnAccess(scopes: RecordScopes): RecordAccess {
	const permissions = usePermissions();
	return { canEdit: allowsSome(permissions, scopes.edit), canDelete: allowsSome(permissions, scopes.delete) };
}

/** Renders `children` only for users holding every one of `permission`; otherwise `fallback`. */
export function Can({
	permission,
	children,
	fallback = null,
}: {
	permission: Permission | Permission[];
	children: ReactNode;
	fallback?: ReactNode;
}) {
	const can = useCan(...(Array.isArray(permission) ? permission : [permission]));
	return can ? children : fallback;
}
