import { collectionPer, crudCollection } from "@/lib/crud/collection";
import type { Locale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../keys";
import {
	type ContinueRow,
	continueRowsOf,
	type HistoryRow,
	historyRowsOf,
	type ProgressRow,
	progressRowsOf,
	type SavedRow,
	savedRowsOf,
} from "./lib/rows";
import type { ContinueRailData, HistoryData, LibraryMedia, SavedState, TitleProgressData } from "./types";

/**
 * The library's rows as TanStack DB collections over the queries its pages already load
 * (docs/guides/marquee.md, "Writes and what shows at once"; decision 0333), for the write hook
 * (useCrudMutation): + My List, ♥, Like, a mark, Continue's Remove and History's Remove and
 * Clear show at once, marked "saving", go back if the server refuses, and are tried again
 * after a lost answer. Each follows the Query cache the layout's and the pages' loaders
 * filled, so the first rows are the server-rendered ones (./lib/rows.ts makes the rows).
 * Only components below Marquee's `<DbScope>` (its frame) import this module, never a route
 * file or `queries.ts` (0189).
 */

/** Everything the profile saved: every My List, ♥ and Like button on every page. */
export const marqueeSavedRows = crudCollection<SavedRow>("marquee-saved", marqueeLibraryKeys.saved(), (cached) =>
	savedRowsOf(cached as SavedState | undefined),
);

/** Continue watching, in every language it was read in (the home's rail and the library's tab). */
export const marqueeContinueRows = crudCollection<ContinueRow>(
	"marquee-continue",
	[...marqueeLibraryKeys.all, "continue"],
	(cached) => continueRowsOf(cached as ContinueRailData | undefined),
);

/** One title's progress on its page: a mark changes its bars and ticks at once. */
export const marqueeProgressRows = collectionPer((locale: string, media: string, id: string) =>
	crudCollection<ProgressRow>(
		`marquee-progress:${locale}:${media}:${id}`,
		marqueeLibraryKeys.title(locale as Locale, media as LibraryMedia, Number(id)),
		(cached) => progressRowsOf(cached as TitleProgressData | undefined),
	),
);

/** History, every page read (Clear empties them all). */
export const marqueeHistoryRows = crudCollection<HistoryRow>(
	"marquee-history",
	[...marqueeLibraryKeys.all, "history"],
	(cached) => historyRowsOf(cached as HistoryData | undefined),
);
