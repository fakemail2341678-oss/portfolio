import { createFileRoute, notFound } from "@tanstack/react-router";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { MarqueeWatchPage } from "@/features/marquee/player/components/watch-page";
import { titleRouteParams, watchSearchSchema } from "@/features/marquee/search";
import { getLocale } from "@/paraglide/runtime";

/**
 * /app/marquee/watch/movie/550-fight-club, /app/marquee/watch/series/1396-breaking-bad?s=1&e=2:
 * the watch page (PLAN Task 64, decision 0236). Private (noindex). A series without
 * `?s=&e=` plays where the viewer is, else its first episode. A blocked or unknown title
 * or episode is Marquee's 404; TMDB failing a 503.
 */
export const Route = createFileRoute("/_marquee/app/marquee/watch/$type/$id")({
	validateSearch: watchSearchSchema,
	loaderDeps: ({ search }) => ({ s: search.s, e: search.e }),
	loader: async ({ context, params, deps }) => {
		const parsed = titleRouteParams(params);
		if (!parsed) throw notFound();
		const { loadWatchPage } = await import("@/features/marquee/player/load");
		return loadWatchPage(context.queryClient, getLocale(), parsed, deps);
	},
	head: ({ loaderData }) => marqueeHead(loaderData?.title),
	component: MarqueeWatchPage,
});
