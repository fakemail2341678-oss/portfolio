import { createFileRoute } from "@tanstack/react-router";
import {
	MarqueeCollectionsPage,
	MarqueeCollectionsPending,
} from "@/features/marquee/admin/curation/components/collection-list";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee/collections: lists of titles the admin puts together (PLAN Task 69). */
export const Route = createFileRoute("/_admin/admin/marquee/collections/")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeCollectionsQueryOptions } = await import("@/features/marquee/admin/queries");
		await ensureQuery(context.queryClient, marqueeCollectionsQueryOptions());
	},
	head: titleHead(m.marquee_admin_collections_title),
	pendingComponent: MarqueeCollectionsPending,
	component: MarqueeCollectionsPage,
});
