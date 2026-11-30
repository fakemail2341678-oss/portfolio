import { createFileRoute } from "@tanstack/react-router";
import { loadUploadSettings } from "@/features/attachments/load";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { TestCrudNewPage } from "@/features/test-crud/components/test-crud-detail";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/test-crud/new")({
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "test-crud:create"),
	// The form's image field (decision 0306).
	loader: async ({ context }) => {
		const { ADMIN_UPLOADS } = await import("@/features/attachments/lib/upload");
		await loadUploadSettings(context.queryClient, context.session, ADMIN_UPLOADS);
	},
	staticData: { breadcrumb: staticCrumb(m.test_crud_new_title) },
	head: titleHead(m.test_crud_new_title),
	component: TestCrudNewPage,
});
