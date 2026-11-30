import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { MarqueeDiscoverPage } from "@/features/marquee/discover/components/discover-page";
import { marqueeDiscoverHead } from "@/features/marquee/home/head";
import { DISCOVER_DEFAULTS, discoverSearchSchema } from "@/features/marquee/search";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee/discover: TMDB's discover under Marquee's filters, all in the address (PLAN Task 66). Indexable. */
export const Route = createFileRoute("/_marquee/app/marquee/discover")({
	validateSearch: discoverSearchSchema,
	search: { middlewares: [stripSearchParams(DISCOVER_DEFAULTS)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context, deps }) => {
		const { loadDiscoverPage } = await import("@/features/marquee/search/load");
		await loadDiscoverPage(context.queryClient, getLocale(), deps);
	},
	head: () => marqueeDiscoverHead(),
	component: MarqueeDiscoverPage,
});
