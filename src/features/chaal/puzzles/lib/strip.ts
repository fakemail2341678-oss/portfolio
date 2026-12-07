import type { Trainer } from "./trainer";

/**
 * The puzzle's move strip (Task 119a, the comp's annotated list): every move from the
 * puzzle's position, numbered as in the game, with what it was. The player's right moves
 * take the annotator's "!", a wrong one on the board its "?", the opponent's replies and the
 * solution's moves none; the player's turn ends the strip with its number and a "?" to find.
 */
export type StripEntry = {
	/** The move's number in the game. */
	number: number;
	/** Black's move ("12…"), else White's ("12."). */
	black: boolean;
	/** The move in SAN; null for the move still to find. */
	san: string | null;
	/** right: the player's; reply: the opponent's; shown: the solution's; wrong: a miss on the board; now: the player's turn. */
	kind: "right" | "reply" | "shown" | "wrong" | "now";
};

/** The puzzle position's side to move and move number, from its FEN. */
function startOf(fen: string): { black: boolean; number: number } {
	const [, side, , , , full] = fen.split(" ");
	const number = Number(full);
	return { black: side === "b", number: Number.isInteger(number) && number > 0 ? number : 1 };
}

/** The strip for the trainer's state. */
export function stripOf(trainer: Trainer): StripEntry[] {
	const start = startOf(trainer.puzzle.fen);
	const at = (ply: number) => {
		const black = start.black ? ply % 2 === 0 : ply % 2 === 1;
		const number = start.number + Math.floor((ply + (start.black ? 1 : 0)) / 2);
		return { black, number };
	};
	const entries: StripEntry[] = trainer.moves.map((move, ply) => {
		const shown = trainer.shownFrom !== null && ply >= trainer.shownFrom;
		const kind = shown ? "shown" : ply % 2 === 0 ? "right" : "reply";
		return { ...at(ply), san: move.san, kind };
	});
	const next = trainer.moves.length;
	if (trainer.phase === "wrong" && trainer.lastMove) {
		entries.push({ ...at(next), san: trainer.lastMove.san, kind: "wrong" });
	} else if (trainer.phase === "intro" || trainer.phase === "play") {
		entries.push({ ...at(next), san: null, kind: "now" });
	}
	return entries;
}
