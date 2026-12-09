import { createFileRoute } from "@tanstack/react-router";
import { loadUploadSettings } from "@/features/attachments/load";
import { assertRouteAnyPermission } from "@/features/rbac/lib/route-guard";
import { TestCrudEditPage } from "@/features/test-crud/components/test-crud-detail";
import { loaderTitleCrumb } from "@/lib/breadcrumbs";
import { loadEditableOr403, titleHead } from "@/lib/crud/route";
import { idSchema } from "@/lib/crud/schema";
import { parseParams } from "@/lib/list/params";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/test-crud/$id")({
	// Only UUIDs match this route; anything else falls through to the localized 404
	// without a server round trip ("new" is its own route and matches first).
	params: { parse: (raw) => parseParams(idSchema, raw) },
	// Editing every item, or only the user's own: the loader refuses someone else's (decision 0444).
	beforeLoad: ({ context }) => assertRouteAnyPermission(context.session, "test-crud:update", "test-crud:update-own"),
	// Only what the breadcrumb needs; the item itself travels in the Query cache.
	loader: async ({ context, params }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const [{ testCrudDetailQueryOptions }, { ADMIN_UPLOADS }] = await Promise.all([
			import("@/features/test-crud/queries"),
			import("@/features/attachments/lib/upload"),
		]);
		const [item] = await Promise.all([
			loadEditableOr403(context.queryClient, testCrudDetailQueryOptions(params.id)),
			// The form's image field (decision 0306).
			loadUploadSettings(context.queryClient, context.session, ADMIN_UPLOADS),
		]);
		return { title: item.title };
	},
	staticData: { breadcrumb: loaderTitleCrumb },
	head: titleHead(m.test_crud_edit_title),
	component: TestCrudEditPage,
});
