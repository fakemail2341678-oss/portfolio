import { createFileRoute } from "@tanstack/react-router";
import { MarqueeOverviewPage } from "@/features/marquee/admin/overview/components/overview-page";
import { marqueeOverviewSearch } from "@/features/marquee/admin/search";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee: the numbers (PLAN Task 69). */
export const Route = createFileRoute("/_admin/admin/marquee/")({
	validateSearch: marqueeOverviewSearch,
	loaderDeps: ({ search }) => ({ range: search.range }),
	loader: async ({ context, deps }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeOverviewQueryOptions } = await import("@/features/marquee/admin/queries");
		await ensureQuery(context.queryClient, marqueeOverviewQueryOptions(deps.range));
	},
	head: titleHead(m.marquee_admin_overview_title),
	component: MarqueeOverviewPage,
});
