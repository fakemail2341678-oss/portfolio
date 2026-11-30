import { createFileRoute } from "@tanstack/react-router";
import { MARQUEE_TAKEDOWNS_TABLE_ID, marqueeTakedownList } from "@/features/marquee/admin/search";
import {
	MarqueeTakedownsPage,
	MarqueeTakedownsPending,
} from "@/features/marquee/admin/titles/components/takedown-list";
import { listLoader, listSearch, titleHead } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";

/** /admin/marquee/titles: the takedowns (PLAN Task 65). */
export const Route = createFileRoute("/_admin/admin/marquee/titles/")({
	...listSearch(marqueeTakedownList.search, marqueeTakedownList.defaults),
	loaderDeps: ({ search }) => search,
	loader: async (route) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeTakedownsQueryOptions } = await import("@/features/marquee/admin/queries");
		return listLoader(route, { tableId: MARQUEE_TAKEDOWNS_TABLE_ID, query: marqueeTakedownsQueryOptions });
	},
	head: titleHead(m.marquee_admin_takedowns_title),
	pendingComponent: MarqueeTakedownsPending,
	component: MarqueeTakedownsPage,
});
