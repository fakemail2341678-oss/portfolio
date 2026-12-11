import { describe, expect, it } from "vitest";
import { play } from "@/features/chaal/chess/lib/rules";
import { mistakesOf, viewerSide } from "@/features/chaal/game/lib/mistakes";
import { replayLine } from "@/features/chaal/game/lib/replay";
import { showOpponentMove, startTrainer, tryMove } from "@/features/chaal/puzzles/lib/trainer";
import { gameSearch } from "@/features/chaal/search";
import { gameExportAnswer } from "@/server/chaal/lichess/schemas/players";
import { lichessFixtureName, readLichessFixture } from "../../e2e/harness/lichess";

/**
 * The mistakes trainer (Task 54, decision 0480): a recorded, analysed game's mistakes and
 * blunders as positions for the puzzle trainer, by side, and its URL.
 */

const GAME_EXPORT = { pgnInJson: "true", clocks: "true", evals: "true", opening: "true", literate: "false" };

function exported() {
	const raw = readLichessFixture(lichessFixtureName("api", "/game/export/T8myeL3d", Object.entries(GAME_EXPORT)));
	if (!raw) throw new Error("tests/fixtures/lichess: the game export (pnpm lichess:record players)");
	return gameExportAnswer.parse(JSON.parse(raw));
}

/** A side's mistakes and blunders as Lichess's summary counts them. */
const counted = (summary: { mistake: number; blunder: number } | null) =>
	summary ? summary.mistake + summary.blunder : 0;

describe("A game's mistakes, to practise", () => {
	it("each mistake and blunder opens on the opponent's move, the analysis's best move to find", () => {
		const game = exported();
		const mistakes = mistakesOf(game, replayLine(game));
		expect(mistakes.map((mistake) => mistake.index)).toEqual(
			[...mistakes.map((mistake) => mistake.index)].sort((a, b) => a - b),
		);
		expect(mistakes.every((mistake) => mistake.judgement === "mistake" || mistake.judgement === "blunder")).toBe(true);
		// Black's 10th move: Ne5?? after White's Nd5, where Nxd4 was the move.
		const first = mistakes[0];
		expect(first).toMatchObject({
			id: "T8myeL3d-19",
			index: 19,
			number: 10,
			color: "black",
			judgement: "blunder",
			lastMove: { san: "Nd5" },
			played: { san: "Ne5" },
			best: { uci: "c6d4", san: "Nxd4" },
			solution: ["c6d4"],
		});
		if (!first) throw new Error("no mistake");
		expect(play(first.before, first.lastMove.uci)?.fen).toBe(first.fen);
	});

	it("one side's: as many as Lichess's summary counts for it", () => {
		const game = exported();
		const line = replayLine(game);
		const white = mistakesOf(game, line, "white");
		const black = mistakesOf(game, line, "black");
		expect(white.length).toBe(counted(game.white.analysis));
		expect(black.length).toBe(counted(game.black.analysis));
		expect(white.every((mistake) => mistake.color === "white")).toBe(true);
		expect(mistakesOf(game, line)).toHaveLength(white.length + black.length);
	});

	it("on the trainer the game's move is a miss and the best move solves it", () => {
		const game = exported();
		const [first] = mistakesOf(game, replayLine(game));
		if (!first) throw new Error("no mistake");
		const turn = showOpponentMove(startTrainer(first));
		const played = play(turn.fen, first.played.uci);
		const best = play(turn.fen, first.best.uci);
		if (!played || !best) throw new Error("the moves don't play");
		expect(tryMove(turn, played).verdict).toBe("wrong");
		expect(tryMove(turn, best).verdict).toBe("solved");
	});

	it("a game without the analysis has none", () => {
		const game = exported();
		expect(mistakesOf({ ...game, analysis: null }, replayLine(game))).toEqual([]);
	});

	it("the viewer's side when they played it, any case; else both", () => {
		const game = exported();
		expect(viewerSide(game, game.white.name.toUpperCase())).toBe("white");
		expect(viewerSide(game, game.black.name)).toBe("black");
		expect(viewerSide(game, "someone_else")).toBe("all");
		expect(viewerSide(game, null)).toBe("all");
	});

	it("the URL: a side to practise, anything else is the replay", () => {
		expect(gameSearch.parse({ practice: "black" })).toEqual({ practice: "black" });
		expect(gameSearch.parse({ practice: "both" })).toEqual({});
		expect(gameSearch.parse({ utm_source: "x" })).toEqual({});
	});
});
