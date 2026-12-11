import { play, turnOf } from "../../chess/lib/rules";
import type { ChaalReplay, Judgement } from "../../players/schema";
import type { TrainerMove, TrainerPuzzle } from "../../puzzles/lib/trainer";
import type { ReplayLine } from "./replay";

/**
 * The mistakes trainer (Task 54, decision 0480): a finished game's mistakes and blunders, as
 * Lichess's analysis judged them, made into positions to solve on the puzzle trainer. Each
 * opens on the position before the opponent's move, that move plays, and the player finds
 * the move Lichess's analysis gave instead (its `best`, one move: the engine's line after it
 * is a line, not the only answer). Any mate solves, as in a puzzle. Pure.
 */

/** Which side's mistakes: both, or one player's. */
export const MISTAKE_SIDES = ["all", "white", "black"] as const;
export type MistakeSide = (typeof MISTAKE_SIDES)[number];

/** The judgements worth practising: an inaccuracy's better move is often a matter of taste. */
const PRACTISED: ReadonlySet<Judgement> = new Set<Judgement>(["mistake", "blunder"]);

export type GameMistake = TrainerPuzzle & {
	/** The move's index in the game (0 is White's first). */
	index: number;
	/** Its number in the game ("14." or "14…"). */
	number: number;
	judgement: Judgement;
	/** What was played in the game instead of the best move. */
	played: TrainerMove;
	/** The move the analysis gave instead: the solution. */
	best: TrainerMove;
};

/**
 * The game's mistakes and blunders in order, for `side`. A move without Lichess's best move,
 * the game's first move (no opponent's move to open on), a move past where the replay
 * stopped, and a best move that doesn't play from the position are left out.
 */
export function mistakesOf(
	game: Pick<ChaalReplay, "id" | "moves" | "analysis">,
	line: ReplayLine,
	side: MistakeSide = "all",
): GameMistake[] {
	const mistakes: GameMistake[] = [];
	for (const [index, analysis] of (game.analysis ?? []).entries()) {
		if (index === 0 || !analysis.best || !analysis.judgement || !PRACTISED.has(analysis.judgement)) continue;
		const before = line.tree.nodes[line.ids[index - 1] ?? ""];
		const at = line.tree.nodes[line.ids[index] ?? ""];
		const after = line.tree.nodes[line.ids[index + 1] ?? ""];
		if (!before || !at?.uci || !at.san || !after?.uci || !after.san) continue;
		const color = turnOf(at.fen);
		if (side !== "all" && side !== color) continue;
		const best = play(at.fen, analysis.best);
		if (!best || best.uci === after.uci) continue;
		const [, , , , , full] = at.fen.split(" ");
		mistakes.push({
			id: `${game.id}-${index}`,
			before: before.fen,
			lastMove: { uci: at.uci, san: at.san },
			fen: at.fen,
			color,
			solution: [best.uci],
			index,
			number: Number(full) || 1,
			judgement: analysis.judgement,
			played: { uci: after.uci, san: after.san },
			best: { uci: best.uci, san: best.san },
		});
	}
	return mistakes;
}

/** The side whose mistakes a viewer practises first: their own when they played the game, else both. */
export function viewerSide(
	game: Pick<ChaalReplay, "white" | "black">,
	username: string | null | undefined,
): MistakeSide {
	if (!username) return "all";
	const name = username.toLowerCase();
	if (game.white.name.toLowerCase() === name) return "white";
	if (game.black.name.toLowerCase() === name) return "black";
	return "all";
}
