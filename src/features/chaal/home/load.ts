import type { QueryClient } from "@tanstack/react-query";
import { ensureQuery } from "@/lib/query";
import { dailyPuzzleQueryOptions } from "../puzzles/queries";
import { tvQueryOptions } from "../watch/queries";
import { chaalHomeQueryOptions } from "./queries";

/**
 * The home's loader (Task 119, decision 0337): the curated sections, the puzzle of the day and
 * the TV's games, side by side, so the first paint has them all. A refused or failed read from
 * Lichess (puzzles or Watch switched off, Lichess away) leaves its part of the page out.
 */
export async function loadHomePage(queryClient: QueryClient) {
	await Promise.all([
		ensureQuery(queryClient, chaalHomeQueryOptions()),
		ensureQuery(queryClient, dailyPuzzleQueryOptions()).catch(() => undefined),
		ensureQuery(queryClient, tvQueryOptions()).catch(() => undefined),
	]);
}
