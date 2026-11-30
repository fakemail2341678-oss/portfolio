import { createFileRoute } from "@tanstack/react-router";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { MarqueeSchedulePage } from "@/features/marquee/schedule/components/schedule-page";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

/**
 * /app/marquee/schedule: followed series for the next 14 days and anime airing this week,
 * by day (PLAN Task 68, decision 0241). Noindex.
 */
export const Route = createFileRoute("/_marquee/app/marquee/schedule")({
	loader: async ({ context }) => {
		const { loadSchedulePage } = await import("@/features/marquee/schedule/load");
		await loadSchedulePage(context.queryClient, getLocale(), Boolean(context.session));
	},
	head: () => marqueeHead(m.marquee_schedule_title()),
	component: MarqueeSchedulePage,
});
