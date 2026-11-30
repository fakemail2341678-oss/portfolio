import type { ReactNode } from "react";
// biome-ignore lint/style/noRestrictedImports: a type only, erased at build: the standard allows it, the lint rule cannot tell
import type { Permission } from "@/features/rbac/lib/permissions";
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
