import { createFileRoute } from "@tanstack/react-router";
import { MarqueeReportsPage, MarqueeReportsPending } from "@/features/marquee/admin/reports/components/report-list";
import { MARQUEE_REPORTS_TABLE_ID, marqueeReportList } from "@/features/marquee/admin/search";
import { staticCrumb } from "@/lib/breadcrumbs";
import { listLoader, listSearch, titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee/reports: viewers' reports, open ones first (PLAN Task 65). */
export const Route = createFileRoute("/_admin/admin/marquee/reports")({
	...listSearch(marqueeReportList.search, marqueeReportList.defaults),
	loaderDeps: ({ search }) => search,
	loader: async (route) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeReportsQueryOptions, marqueeSourcesQueryOptions } = await import("@/features/marquee/admin/queries");
		return listLoader(route, {
			tableId: MARQUEE_REPORTS_TABLE_ID,
			query: marqueeReportsQueryOptions,
			also: (queryClient) => ensureQuery(queryClient, marqueeSourcesQueryOptions()),
		});
	},
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_reports_title) },
	head: titleHead(m.marquee_admin_reports_title),
	pendingComponent: MarqueeReportsPending,
	component: MarqueeReportsPage,
});
