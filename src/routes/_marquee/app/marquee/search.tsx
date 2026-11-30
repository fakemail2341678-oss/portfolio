import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { searchPageSchema } from "@/features/marquee/search";
import { MarqueeSearchPage } from "@/features/marquee/search/components/search-page";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

/**
 * /app/marquee/search?q=: TMDB's search in tabs (PLAN Task 66). Noindex. A search shown
 * (not a preload) is counted in `pd_search_stat`.
 */
export const Route = createFileRoute("/_marquee/app/marquee/search")({
	validateSearch: searchPageSchema,
	search: { middlewares: [stripSearchParams({ q: "", tab: "all", page: 1 })] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context, deps, preload }) => {
		const { loadSearchPage } = await import("@/features/marquee/search/load");
		await loadSearchPage(context.queryClient, getLocale(), deps, !preload);
	},
	head: ({ match }) =>
		marqueeHead(match.search.q ? m.marquee_search_title_for({ q: match.search.q }) : m.marquee_search_title()),
	component: MarqueeSearchPage,
});
