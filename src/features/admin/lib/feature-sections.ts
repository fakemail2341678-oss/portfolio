import { linkOptions } from "@tanstack/react-router";
import { DatabaseIcon } from "lucide-react";
import { m } from "@/paraglide/messages";
import type { AdminSection } from "./sections";

/**
 * The sections of the features made with `pnpm new:feature`, in the sidebar's Content group (Test
 * CRUD is the first): `ADMIN_SECTIONS` takes them in. The generator adds each feature's section
 * here, so a new feature grows this file and not `sections.ts`, which is held to its length
 * (decision 0454).
 */
export const FEATURE_SECTIONS: ReadonlyArray<AdminSection> = [
	{
		...linkOptions({ to: "/admin/test-crud" }),
		label: m.admin_nav_test_crud,
		description: m.test_crud_admin_description,
		icon: DatabaseIcon,
		permission: "test-crud:read",
		group: "content",
		keywords: m.admin_keywords_test_crud,
	},
	// @new-feature:admin-sections
];
