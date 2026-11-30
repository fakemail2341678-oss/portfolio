import { createFileRoute } from "@tanstack/react-router";
import { MarqueeLayoutPage } from "@/features/marquee/admin/curation/components/layout-page";
import { marqueePageSearch } from "@/features/marquee/admin/search";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee/layout: the rails of the home and each hub (PLAN Task 69). */
export const Route = createFileRoute("/_admin/admin/marquee/layout")({
	validateSearch: marqueePageSearch,
	loaderDeps: ({ search }) => ({ page: search.page }),
	loader: async ({ context, deps }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeLayoutQueryOptions } = await import("@/features/marquee/admin/queries");
		await ensureQuery(context.queryClient, marqueeLayoutQueryOptions(deps.page));
	},
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_layout_title) },
	head: titleHead(m.marquee_admin_layout_title),
	component: MarqueeLayoutPage,
});
