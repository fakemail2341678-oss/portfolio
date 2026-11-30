import { createFileRoute, notFound } from "@tanstack/react-router";
import { MarqueeHubPage } from "@/features/marquee/home/components/marquee-page";
import { marqueePageHead } from "@/features/marquee/home/head";
import { isMarqueeHub } from "@/features/marquee/search";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee/movies, /series and /anime: a hub's billboard and rails (PLAN Task 62). Anything else is Marquee's 404. */
export const Route = createFileRoute("/_marquee/app/marquee/$hub")({
	loader: async ({ context, params }) => {
		if (!isMarqueeHub(params.hub)) throw notFound();
		const { loadMarqueePage } = await import("@/features/marquee/home/load");
		return loadMarqueePage(context.queryClient, getLocale(), params.hub);
	},
	head: ({ params }) => marqueePageHead(isMarqueeHub(params.hub) ? params.hub : "home"),
	component: MarqueeHubPage,
});
