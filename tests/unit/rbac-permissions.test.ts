import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, isPermission, permissionsOf, RESOURCES } from "@/features/rbac/lib/permissions";

/**
 * The permission catalog's helpers: what the matrix and the guards read (decision 0412: in the
 * mutation run, G24).
 */
describe("the permission catalog", () => {
	it("gives each resource its own permissions, and only those", () => {
		expect(permissionsOf("roles")).toEqual(["roles:read", "roles:manage"]);
		expect(permissionsOf("users")).toEqual(["users:read", "users:invite", "users:update", "users:ban"]);
		// The catalog is exactly every resource's permissions, in order.
		expect(RESOURCES.flatMap((resource) => permissionsOf(resource))).toEqual(ALL_PERMISSIONS);
	});

	it("knows its permissions and nothing else", () => {
		expect(isPermission("roles:manage")).toBe(true);
		expect(isPermission("roles:delete")).toBe(false);
		expect(isPermission("roles")).toBe(false);
	});
});
