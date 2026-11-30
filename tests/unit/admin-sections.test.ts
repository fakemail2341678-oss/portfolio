import { describe, expect, it } from "vitest";
import { permittedSections } from "@/features/admin/lib/sections";
import type { Permission } from "@/features/rbac/lib/permissions";

/** Which admin sections the sidebar and the palette offer (src/features/admin/lib/sections.ts). */

const paths = (permissions: Permission[]) => permittedSections(permissions).map((section) => String(section.to));

describe("permittedSections", () => {
	it("offers a section for its permission, and personal pages to anyone", () => {
		expect(paths(["test-crud:read"])).toContain("/admin/test-crud");
		expect(paths([])).not.toContain("/admin/test-crud");
		expect(paths([]).length).toBeGreaterThan(0);
	});

	// taskline:start
	it("offers a product's page only with the product's read permission too, which its layout asks for", () => {
		expect(paths(["taskline:time"])).not.toContain("/admin/taskline/timesheets");
		expect(paths(["taskline:read", "taskline:time"])).toContain("/admin/taskline/timesheets");
		expect(paths(["taskline:read"])).not.toContain("/admin/taskline/timesheets");
	});
	// taskline:end
});
