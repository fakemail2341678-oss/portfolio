import { createFileRoute } from "@tanstack/react-router";
import { MarqueeSourceEditPage } from "@/features/marquee/admin/sources/components/source-form";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { loaderTitleCrumb } from "@/lib/breadcrumbs";
import { loadDetailOr404, titleHead } from "@/lib/crud/route";
import { idSchema } from "@/lib/crud/schema";
import { localizedValue } from "@/lib/i18n/localized";
import { parseParams } from "@/lib/list/params";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/marquee/sources/$id")({
	// Only UUIDs match; anything else is the 404 without a round trip ("new" matches first).
	params: { parse: (raw) => parseParams(idSchema, raw) },
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:configure"),
	loader: async ({ context, params }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeSourceQueryOptions } = await import("@/features/marquee/admin/queries");
		const source = await loadDetailOr404(context.queryClient, marqueeSourceQueryOptions(params.id));
		return { title: localizedValue(source.name) };
	},
	staticData: { breadcrumb: loaderTitleCrumb },
	head: titleHead(m.marquee_admin_source_edit_title),
	component: MarqueeSourceEditPage,
});
