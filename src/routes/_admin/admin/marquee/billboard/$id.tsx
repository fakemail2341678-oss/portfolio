import { createFileRoute } from "@tanstack/react-router";
import { MarqueeBillboardEditPage } from "@/features/marquee/admin/curation/components/billboard-form";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";
import { loadDetailOr404, titleHead } from "@/lib/crud/route";
import { idSchema } from "@/lib/crud/schema";
import { parseParams } from "@/lib/list/params";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/marquee/billboard/$id")({
	// Only UUIDs match; anything else is the 404 without a round trip ("new" matches first).
	params: { parse: (raw) => parseParams(idSchema, raw) },
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:curate"),
	loader: async ({ context, params }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeBillboardQueryOptions } = await import("@/features/marquee/admin/queries");
		await loadDetailOr404(context.queryClient, marqueeBillboardQueryOptions(params.id));
	},
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_billboard_edit_title) },
	head: titleHead(m.marquee_admin_billboard_edit_title),
	component: MarqueeBillboardEditPage,
});
