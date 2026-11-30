import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { MarqueeLibraryPage } from "@/features/marquee/library/components/library-page";
import { LIBRARY_DEFAULTS, librarySearchSchema } from "@/features/marquee/search";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

/**
 * /app/marquee/library/{list,favourites,continue,history}: the profile's library (PLAN Task
 * 67, decision 0240). Private (noindex). An unknown tab is Marquee's 404.
 */
export const Route = createFileRoute("/_marquee/app/marquee/library/$tab")({
	validateSearch: librarySearchSchema,
	search: { middlewares: [stripSearchParams(LIBRARY_DEFAULTS)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context, params, deps }) => {
		const { loadLibraryPage } = await import("@/features/marquee/library/load");
		await loadLibraryPage(context.queryClient, getLocale(), params.tab, deps, Boolean(context.session));
	},
	head: ({ params }) =>
		marqueeHead(
			params.tab === "favourites"
				? m.marquee_library_favourites()
				: params.tab === "continue"
					? m.marquee_continue_watching()
					: params.tab === "history"
						? m.marquee_library_history()
						: m.marquee_my_list(),
		),
	component: MarqueeLibraryPage,
});
