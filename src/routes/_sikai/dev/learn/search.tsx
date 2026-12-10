import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { SearchPage } from "@/features/sikai/components/search-page";
import { sikaiTitle } from "@/features/sikai/lib/brand";
import { SIKAI_SEARCH_DEFAULTS, sikaiSearchSchema } from "@/features/sikai/search";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /dev/learn/search?q=: the lessons' sections that hold every word (decision 0449). */
export const Route = createFileRoute("/_sikai/dev/learn/search")({
	validateSearch: sikaiSearchSchema,
	search: { middlewares: [stripSearchParams(SIKAI_SEARCH_DEFAULTS)] },
	loaderDeps: ({ search }) => ({ q: search.q }),
	loader: async ({ context, deps }) => {
		if (!deps.q) return;
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { sikaiSearchQueryOptions } = await import("@/features/sikai/queries");
		await ensureQuery(context.queryClient, sikaiSearchQueryOptions(deps.q));
	},
	head: () => ({ meta: [{ title: sikaiTitle(m.sikai_search_title()) }] }),
	component: SearchPage,
});
