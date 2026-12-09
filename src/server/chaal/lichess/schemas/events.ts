import "@tanstack/react-start/server-only";
import { z } from "zod";
import type {
	ChaalEvent,
	ChaalEventChallenge,
	ChaalEventGame,
	ChaalEventPlayer,
} from "@/features/chaal/live/lib/events";
import { color, named, nameOf } from "./fields";

/**
 * Lichess's answers: The event stream (GET /api/stream/event).
 * Kept lean, as fields.ts says.
 */

// --- The event stream (GET /api/stream/event) --------------------------------------------

const gamePlayer = z
	.object({
		id: z.string().nullish(),
		username: z.string().nullish(),
		name: z.string().nullish(),
		title: z.string().nullish(),
		rating: z.number().nullish(),
		ai: z.number().nullish(),
	})
	.transform(
		(player): ChaalEventPlayer => ({
			id: player.id ?? null,
			name: player.username ?? player.name ?? (player.ai ? `Stockfish level ${player.ai}` : "?"),
			title: player.title ?? null,
			rating: player.rating ?? null,
			aiLevel: player.ai ?? null,
		}),
	);

const eventGame = z
	.object({
		gameId: z.string(),
		color,
		fen: z.string(),
		lastMove: z.string().nullish(),
		source: z.string().nullish(),
		status: named.nullish(),
		variant: named.nullish(),
		speed: z.string().nullish(),
		rated: z.boolean().nullish(),
		hasMoved: z.boolean().nullish(),
		isMyTurn: z.boolean().nullish(),
		secondsLeft: z.number().nullish(),
		opponent: gamePlayer,
		winner: color.nullish(),
		ratingDiff: z.number().nullish(),
		compat: z.object({ board: z.boolean().nullish() }).nullish(),
		tournamentId: z.string().nullish(),
	})
	.transform(
		(game): ChaalEventGame => ({
			id: game.gameId,
			color: game.color,
			fen: game.fen,
			lastMove: game.lastMove ?? "",
			source: game.source ?? "",
			status: nameOf(game.status, "name"),
			variant: nameOf(game.variant, "key"),
			speed: game.speed ?? "",
			rated: game.rated === true,
			hasMoved: game.hasMoved === true,
			isMyTurn: game.isMyTurn === true,
			secondsLeft: game.secondsLeft ?? null,
			opponent: game.opponent,
			winner: game.winner ?? null,
			ratingDiff: game.ratingDiff ?? null,
			boardCompatible: game.compat?.board !== false,
			tournamentId: game.tournamentId ?? null,
		}),
	);

export const eventChallenge = z
	.object({
		id: z.string(),
		status: z.string().nullish(),
		challenger: gamePlayer.nullish(),
		destUser: gamePlayer.nullish(),
		variant: named.nullish(),
		rated: z.boolean().nullish(),
		speed: z.string().nullish(),
		timeControl: z
			.object({
				type: z.string(),
				limit: z.number().nullish(),
				increment: z.number().nullish(),
				daysPerTurn: z.number().nullish(),
			})
			.nullish(),
		color: z.string().nullish(),
		finalColor: color.nullish(),
		declineReasonKey: z.string().nullish(),
	})
	.transform(
		(challenge): ChaalEventChallenge => ({
			id: challenge.id,
			status: challenge.status ?? "",
			challenger: challenge.challenger ?? null,
			destUser: challenge.destUser ?? null,
			variant: nameOf(challenge.variant, "key"),
			rated: challenge.rated === true,
			speed: challenge.speed ?? "",
			timeControl: {
				type: challenge.timeControl?.type ?? "unlimited",
				limit: challenge.timeControl?.limit ?? null,
				increment: challenge.timeControl?.increment ?? null,
				daysPerTurn: challenge.timeControl?.daysPerTurn ?? null,
			},
			color: challenge.color ?? "random",
			finalColor: challenge.finalColor ?? null,
			declineReasonKey: challenge.declineReasonKey ?? null,
		}),
	);

const streamEvent = z.discriminatedUnion("type", [
	z.object({ type: z.enum(["gameStart", "gameFinish"]), game: eventGame }),
	z.object({ type: z.enum(["challenge", "challengeCanceled", "challengeDeclined"]), challenge: eventChallenge }),
]);

/**
 * One line of Lichess's event stream as Chaal's event, or null when it isn't one Chaal
 * knows (a new event type, or a shape that changed): those are dropped, never passed on.
 */
export function mapStreamEvent(value: unknown): ChaalEvent | null {
	const parsed = streamEvent.safeParse(value);
	return parsed.success ? parsed.data : null;
}

/** GET /api/account/playing (Task 78): the games in progress, as the event stream shapes them; one that doesn't read is dropped. */
export const playingAnswer = z
	.object({ nowPlaying: z.array(eventGame.nullable().catch(null)) })
	.transform((answer) => ({
		games: answer.nowPlaying.filter((game): game is ChaalEventGame => game !== null),
	}));

/** GET /api/account with its ratings (Task 78): the player's rating by speed, for a seek's rating range. */
export const accountRatingsAnswer = z
	.object({
		perfs: z.record(z.string(), z.object({ rating: z.number().nullish() }).nullable().catch(null)).nullish(),
	})
	.transform((account) => {
		const ratings: Record<string, number> = {};
		for (const [speed, perf] of Object.entries(account.perfs ?? {})) {
			if (perf?.rating) ratings[speed] = perf.rating;
		}
		return ratings;
	});

/** POST /api/board/seek with days: the correspondence seek's id. */
export const seekAnswer = z.object({ id: z.string().min(1).max(32) }).transform((seek) => ({ id: seek.id }));
