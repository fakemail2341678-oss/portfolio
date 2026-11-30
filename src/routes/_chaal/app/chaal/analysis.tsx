import { createFileRoute } from "@tanstack/react-router";
import { ChaalAnalysisPage } from "@/features/chaal/analysis/components/analysis-page";
import { chaalPageHead } from "@/features/chaal/head";
import { CHAAL_PATHS } from "@/features/chaal/links";
import { analysisSearch } from "@/features/chaal/search";
import { m } from "@/paraglide/messages";

/**
 * /app/chaal/analysis: the analysis board (PLAN Task 75, decision 0264). Indexable. The URL
 * holds the position (`fen`, `moves`, `ply`, `orientation`), drawn on the server; `?id=`
 * opens one of the player's saved analyses, which the loader reads for a session. Only `id`
 * is a dependency: the URL follows the board, and a move must not run the loader again.
 */
export const Route = createFileRoute("/_chaal/app/chaal/analysis")({
	validateSearch: analysisSearch,
	loaderDeps: ({ search }) => ({ id: search.id }),
	loader: async ({ context, location, cause }) =>
		(await import("@/features/chaal/analysis/load")).loadAnalysisPage(context.queryClient, {
			signedIn: Boolean(context.session),
			search: analysisSearch.parse(location.search),
			entering: cause !== "stay",
		}),
	head: () => chaalPageHead(CHAAL_PATHS.analysis, m.chaal_analysis_title(), m.chaal_analysis_description()),
	component: ChaalAnalysisPage,
});
