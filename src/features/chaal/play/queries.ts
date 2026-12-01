import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	acceptChaalChallenge,
	cancelChaalChallenge,
	challengeChaalAi,
	challengeChaalPlayer,
	createChaalChallenge,
	declineChaalChallenge,
	getChaalChallenges,
	seekChaalCorrespondence,
} from "@/functions/chaal/challenges";
import {
	actOnChaalGame,
	getChaalChat,
	getChaalLiveGame,
	playChaalMove,
	sendChaalChat,
} from "@/functions/chaal/live-game";
import { deletedAlready } from "@/lib/crud/write-endings";
import { isAppError } from "@/lib/errors";
import { chaalKeys } from "../keys";
import type {
	ChallengeAiInput,
	ChallengePlayerInput,
	DeclineReason,
	GameAction,
	OpenChallengeInput,
	SeekInput,
} from "./schema";

/**
 * Online play's reads and writes (Task 77). The play hub's loader ensures the challenges
 * for a connected player; the event stream keeps them current after that. A game's page
 * ensures its game; its stream keeps it current.
 */

const notFoundIsNull = (error: unknown) => {
	if (isAppError(error) && error.code === "NOT_FOUND") return null;
	throw error;
};

export const challengesQueryOptions = () =>
	queryOptions({ queryKey: chaalKeys.challenges(), queryFn: () => getChaalChallenges(), retry: false });

export const liveGameQueryOptions = (id: string) =>
	queryOptions({
		queryKey: chaalKeys.liveGame(id),
		// A game that isn't the player's is no game of theirs (null), kept as an answer: the page asks nothing more.
		queryFn: () => getChaalLiveGame({ data: { id } }).catch(notFoundIsNull),
		// The stream carries the game after its first paint.
		staleTime: Number.POSITIVE_INFINITY,
		retry: false,
	});

export const chatQueryOptions = (id: string) =>
	queryOptions({
		queryKey: chaalKeys.chat(id),
		queryFn: () => getChaalChat({ data: { id } }),
		staleTime: Number.POSITIVE_INFINITY,
		retry: false,
	});

/** A play call's key: the game's or the challenge's, under Chaal's root. */
const playKey = (call: string) => [...chaalKeys.all, "play", call];

/**
 * The calls a game's page and the hub make: calls to Lichess for the player, so each waits
 * for the answer (PLAN 15.6), through the write hook (useCrudMutation, decision 0336). A
 * move is shown on the board at once by the game's own state and taken back when Lichess
 * refuses it, so it goes even offline (`networkMode`) and fails there at once. A test or a
 * story passes its own.
 */
export const chaalPlayMutations = {
	move: () =>
		mutationOptions({
			mutationKey: playKey("move"),
			mutationFn: (input: { id: string; uci: string }) => playChaalMove({ data: input }),
			networkMode: "always",
		}),
	/** Resign, abort, offer or answer a draw or a takeback, berserk. */
	act: () =>
		mutationOptions({
			mutationKey: playKey("act"),
			mutationFn: (input: { id: string; action: GameAction }) => actOnChaalGame({ data: input }),
		}),
	chat: () =>
		mutationOptions({
			mutationKey: playKey("chat"),
			mutationFn: (input: { id: string; text: string }) => sendChaalChat({ data: input }),
		}),
	challengeAi: () =>
		mutationOptions({
			mutationKey: playKey("challenge-ai"),
			mutationFn: (input: ChallengeAiInput) => challengeChaalAi({ data: input }),
		}),
	challengePlayer: () =>
		mutationOptions({
			mutationKey: playKey("challenge-player"),
			mutationFn: (input: ChallengePlayerInput) => challengeChaalPlayer({ data: input }),
		}),
	/** An open challenge: a link anyone can take. */
	open: () =>
		mutationOptions({
			mutationKey: playKey("open"),
			mutationFn: (input: OpenChallengeInput) => createChaalChallenge({ data: input }),
		}),
	accept: () =>
		mutationOptions({
			mutationKey: playKey("accept"),
			mutationFn: (id: string) => acceptChaalChallenge({ data: { id } }),
		}),
	decline: () =>
		mutationOptions({
			mutationKey: playKey("decline"),
			mutationFn: (input: { id: string; reason: DeclineReason }) => declineChaalChallenge({ data: input }),
		}),
	cancel: () =>
		mutationOptions({
			mutationKey: playKey("cancel"),
			// One Lichess no longer has (expired, cancelled on lichess.org) is cancelled already.
			mutationFn: (id: string) => cancelChaalChallenge({ data: { id } }).catch(deletedAlready),
		}),
	/** A correspondence seek (Task 78); a clock's goes through the seek stream. */
	seekDays: () =>
		mutationOptions({
			mutationKey: playKey("seek-days"),
			mutationFn: (input: SeekInput) => seekChaalCorrespondence({ data: input }),
		}),
};
export type PlayCalls = typeof chaalPlayMutations;
