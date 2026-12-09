import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, isPermission, permissionsOf, RESOURCES } from "@/features/rbac/lib/permissions";

/**
 * The permission catalog's helpers: what the matrix and the guards read (decision 0412: in the
 * mutation run, G24).
 */
describe("the permission catalog", () => {
	it("gives each resource its own permissions, and only those", () => {
		expect(permissionsOf("roles")).toEqual([
			"roles:read",
			"roles:create",
			"roles:update",
			"roles:delete",
			"roles:grant",
		]);
		expect(permissionsOf("users")).toEqual(["users:read", "users:invite", "users:update", "users:ban"]);
		// The catalog is exactly every resource's permissions, in order.
		expect(RESOURCES.flatMap((resource) => permissionsOf(resource))).toEqual(ALL_PERMISSIONS);
	});

	it("knows its permissions and nothing else", () => {
		expect(isPermission("roles:grant")).toBe(true);
		// Split into create, update, delete and grant (0442): the old name is no longer a permission.
		expect(isPermission("roles:manage")).toBe(false);
		expect(isPermission("roles")).toBe(false);
	});
});
