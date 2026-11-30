import { createFileRoute } from "@tanstack/react-router";
import {
	MarqueeBillboardPage,
	MarqueeBillboardPending,
} from "@/features/marquee/admin/curation/components/billboard-list";
import { marqueePageSearch } from "@/features/marquee/admin/search";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee/billboard: a page's slots (PLAN Task 69). */
export const Route = createFileRoute("/_admin/admin/marquee/billboard/")({
	validateSearch: marqueePageSearch,
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeBillboardsQueryOptions } = await import("@/features/marquee/admin/queries");
		await ensureQuery(context.queryClient, marqueeBillboardsQueryOptions());
	},
	head: titleHead(m.marquee_admin_billboard_title),
	pendingComponent: MarqueeBillboardPending,
	component: MarqueeBillboardPage,
});
