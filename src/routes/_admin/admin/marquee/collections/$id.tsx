import { createFileRoute } from "@tanstack/react-router";
import { MarqueeCollectionEditPage } from "@/features/marquee/admin/curation/components/collection-form";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { loaderTitleCrumb } from "@/lib/breadcrumbs";
import { loadDetailOr404, titleHead } from "@/lib/crud/route";
import { idSchema } from "@/lib/crud/schema";
import { localizedValue } from "@/lib/i18n/localized";
import { parseParams } from "@/lib/list/params";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/marquee/collections/$id")({
	// Only UUIDs match; anything else is the 404 without a round trip ("new" matches first).
	params: { parse: (raw) => parseParams(idSchema, raw) },
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:curate"),
	loader: async ({ context, params }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeAdminCollectionQueryOptions } = await import("@/features/marquee/admin/queries");
		const collection = await loadDetailOr404(context.queryClient, marqueeAdminCollectionQueryOptions(params.id));
		return { title: localizedValue(collection.name) };
	},
	staticData: { breadcrumb: loaderTitleCrumb },
	head: titleHead(m.marquee_admin_collection_edit_title),
	component: MarqueeCollectionEditPage,
});
