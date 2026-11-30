import { createFileRoute } from "@tanstack/react-router";
import { MarqueeSourcesPage, MarqueeSourcesPending } from "@/features/marquee/admin/sources/components/source-list";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee/sources: every source in order, and the kill switch (PLAN Task 65). */
export const Route = createFileRoute("/_admin/admin/marquee/sources/")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeSettingsQueryOptions, marqueeSourcesQueryOptions } = await import(
			"@/features/marquee/admin/queries"
		);
		await Promise.all([
			ensureQuery(context.queryClient, marqueeSourcesQueryOptions()),
			ensureQuery(context.queryClient, marqueeSettingsQueryOptions()),
		]);
	},
	head: titleHead(m.marquee_admin_sources_title),
	pendingComponent: MarqueeSourcesPending,
	component: MarqueeSourcesPage,
});
