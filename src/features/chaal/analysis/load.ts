import type { QueryClient } from "@tanstack/react-query";
import { ensureQuery } from "@/lib/query";
import { nodeOf } from "../chess/lib/tree";
import { FIRST_EXPLORER, OPENING_MAX_PLY } from "./constants";
import { type AnalysisSearch, treeFromSearch } from "./lib/url";
import { analysisQueryOptions, explorerQueryOptions } from "./queries";

/**
 * /app/chaal/analysis's loader (here, not in the route: a route's options are in every page's
 * JavaScript, 0151): for a session, the saved analysis the URL names (another player's id, or
 * one deleted since: the page says so and opens an empty board); and, as the page opens, the
 * opening explorer's first answer for the position the board opens on, so the first paint
 * names the opening and asks nothing more (0306). As the board moves the page reads the
 * explorer itself: the URL follows the board, and a loader run for each move would read
 * positions the explorer's tab may never show. A failed read is the page's to say.
 */
export async function loadAnalysisPage(
	queryClient: QueryClient,
	{ signedIn, search, entering }: { signedIn: boolean; search: AnalysisSearch; entering: boolean },
) {
	const saved =
		search.id && signedIn ? await ensureQuery(queryClient, analysisQueryOptions(search.id)).catch(() => null) : null;
	if (!entering) return;
	// The board's first position, as useAnalysisBoard starts it.
	const { tree, current } = saved ? { tree: saved.tree, current: saved.tree.root } : treeFromSearch(search);
	const node = nodeOf(tree, current);
	if (node.ply > OPENING_MAX_PLY) return;
	await ensureQuery(queryClient, explorerQueryOptions({ ...FIRST_EXPLORER, fen: node.fen })).catch(() => undefined);
}
