import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	deleteChaalAnalysis,
	getChaalAnalysis,
	listChaalAnalyses,
	updateChaalAnalysis,
} from "@/functions/chaal/analyses";
import { getChaalCloudEval, getChaalExplorer, getChaalTablebase, importChaalGame } from "@/functions/chaal/analysis";
import { deletedAlready } from "@/lib/crud/write-endings";
import { chaalKeys } from "../keys";
import type { ExplorerDatabase, ExplorerRating, ExplorerSpeed } from "../schema";
import type { AnalysisInput } from "./schema";

/**
 * The analysis board's reads (Task 75): Lichess's data by position, kept for the visit
 * (a position's answer doesn't change while the page is open), and "My analyses". The
 * route's loader ensures a saved analysis it opens; the rest load as the board moves.
 */

const FOR_THE_VISIT = { staleTime: Number.POSITIVE_INFINITY, gcTime: 10 * 60_000, retry: false } as const;

/** How often a player Lichess is still indexing is asked about again. */
const INDEXING_TRIES = 36;

export const cloudEvalQueryOptions = (fen: string, multiPv: number) =>
	queryOptions({
		queryKey: chaalKeys.cloudEval(fen, multiPv),
		queryFn: () => getChaalCloudEval({ data: { fen, multiPv } }),
		...FOR_THE_VISIT,
	});

export type ExplorerQuery = {
	database: ExplorerDatabase;
	fen: string;
	speeds?: ExplorerSpeed[];
	ratings?: ExplorerRating[];
	player?: string;
	color?: "white" | "black";
};

export const explorerQueryOptions = (query: ExplorerQuery) =>
	queryOptions({
		queryKey: chaalKeys.explorer(query),
		queryFn: () => getChaalExplorer({ data: query }),
		...FOR_THE_VISIT,
		// A player still being indexed: ask again shortly for more games, for a few minutes at most.
		refetchInterval: (state) =>
			state.state.data?.ok && state.state.data.data.indexing && state.state.dataUpdateCount < INDEXING_TRIES
				? 5_000
				: false,
		refetchIntervalInBackground: false,
	});

export const tablebaseQueryOptions = (fen: string) =>
	queryOptions({
		queryKey: chaalKeys.tablebase(fen),
		queryFn: () => getChaalTablebase({ data: { fen } }),
		...FOR_THE_VISIT,
	});

/** A finished Lichess game, for "Import": read once, when asked, and not kept. */
export const importedGameQueryOptions = (id: string) =>
	queryOptions({
		queryKey: chaalKeys.importedGame(id),
		queryFn: () => importChaalGame({ data: { id } }),
		staleTime: 0,
		gcTime: 0,
		retry: false,
	});

/**
 * "My analyses"' writes, run by the write engine (useCrudMutation, decision 0336) over
 * `chaalAnalysisRows`. A save names its row by the browser's id and a delete sent after it
 * landed finds nothing more to take, so both are safe to send again.
 */
export const chaalAnalysisMutations = {
	save: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.analyses(), "save"],
			mutationFn: (input: AnalysisInput) => updateChaalAnalysis({ data: input }),
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.analyses(), "delete"],
			mutationFn: (id: string) => deleteChaalAnalysis({ data: { id } }).catch(deletedAlready),
		}),
};

export const analysesQueryOptions = () =>
	queryOptions({ queryKey: chaalKeys.analyses(), queryFn: () => listChaalAnalyses() });

export const analysisQueryOptions = (id: string) =>
	// A missing analysis stays missing: no retries.
	queryOptions({ queryKey: chaalKeys.analysis(id), queryFn: () => getChaalAnalysis({ data: { id } }), retry: false });
