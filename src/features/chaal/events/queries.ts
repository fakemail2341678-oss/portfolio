import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { joinChaalTournament, leaveChaalTournament } from "@/functions/chaal/tournament-entry";
import { getChaalArena, getChaalSwiss, getChaalTournaments } from "@/functions/chaal/tournaments";
import { poll } from "@/lib/query";
import { chaalKeys } from "../keys";
import { PLAYED_MS, tournamentPoll } from "./lib/poll";
import type { TournamentJoinInput, TournamentKind } from "./schema";

/**
 * Tournaments' reads (Task 83, decision 0273). A page's loader awaits what its first paint
 * shows: the arenas' list, or one tournament (an arena with the standings' page asked for,
 * or a Swiss one with its standings). A tournament being played is read again every 10 s
 * while the page is open.
 */

export const tournamentsQueryOptions = () =>
	queryOptions({ queryKey: chaalKeys.tournaments(), queryFn: () => getChaalTournaments(), staleTime: 60_000 });

export const arenaQueryOptions = (id: string, page: number) =>
	queryOptions({
		queryKey: chaalKeys.arena(id, page),
		queryFn: () => getChaalArena({ data: { id, page } }),
		retry: false,
		...poll(PLAYED_MS),
		refetchInterval: (query) => {
			const arena = query.state.data?.arena;
			return tournamentPoll(arena?.status, arena?.startsAt ?? null, Date.now());
		},
	});

export const swissQueryOptions = (id: string) =>
	queryOptions({
		queryKey: chaalKeys.swiss(id),
		queryFn: () => getChaalSwiss({ data: { id } }),
		retry: false,
		...poll(PLAYED_MS),
		refetchInterval: (query) => {
			const swiss = query.state.data?.swiss;
			return tournamentPoll(swiss?.status, swiss ? (swiss.nextRoundAt ?? swiss.startsAt) : null, Date.now());
		},
	});

/**
 * Calls to Lichess for the player: each waits for Lichess's answer (PLAN 15.6), through
 * the write hook (useCrudMutation, decision 0336).
 */
export const chaalEventsMutations = {
	join: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.all, "tournament", "join"],
			mutationFn: (input: TournamentJoinInput) => joinChaalTournament({ data: input }),
		}),
	/** Withdraws from a Swiss, or pauses in an arena. */
	withdraw: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.all, "tournament", "withdraw"],
			mutationFn: (input: { kind: TournamentKind; id: string }) => leaveChaalTournament({ data: input }),
		}),
};
