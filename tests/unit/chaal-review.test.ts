import { describe, expect, it } from "vitest";
import { fitTags, fitTree } from "@/features/chaal/analysis/lib/fit";
import { ANALYSIS_COMMENT_MAX, gameTreeSchema } from "@/features/chaal/analysis/schema";
import { toggleShape } from "@/features/chaal/board/components/shapes-overlay";
import { formatScore, winChance } from "@/features/chaal/chess/lib/eval";
import { readPgn } from "@/features/chaal/chess/lib/pgn";
import { checkFen, legalDests, START_FEN } from "@/features/chaal/chess/lib/rules";
import {
	createTree,
	deleteFrom,
	type GameTree,
	mainline,
	nodeOf,
	playOn,
	putBack,
	setComment,
	verifyTree,
} from "@/features/chaal/chess/lib/tree";
import { readInfo } from "@/features/chaal/engine/lib/uci";
import { figure, withKeys } from "@/features/chaal/lib/text";

/**
 * The chess core's and the analysis board's fixes from Chaal's code review (Part 9 Task 126e,
 * decision 0362): positions a FEN can't have, PGN that reads, a mate on the board, undoing a
 * delete, imports that save, and shapes.
 */

function line(...sans: string[]): { tree: GameTree; ids: string[] } {
	let tree = createTree();
	const ids = [tree.root];
	for (const san of sans) {
		const played = playOn(tree, ids.at(-1) ?? tree.root, san);
		if (!played) throw new Error(san);
		tree = played.tree;
		ids.push(played.id);
	}
	return { tree, ids };
}

describe("positions a FEN can't have", () => {
	it("a right to castle whose king or rook isn't at home is no right", () => {
		const bare = checkFen("4k3/8/8/8/8/8/8/4K3 w KQkq - 0 1");
		expect(bare).toEqual({ ok: true, fen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1" });
		if (!bare.ok) return;
		expect(legalDests(bare.fen).get("e1")).not.toContain("g1");
		expect(checkFen("r3k2r/8/8/8/8/8/8/4K2R w KQkq - 0 1")).toEqual({
			ok: true,
			fen: "r3k2r/8/8/8/8/8/8/4K2R w Kkq - 0 1",
		});
		expect(checkFen(START_FEN)).toEqual({ ok: true, fen: START_FEN });
	});

	it("more men than a side has, or nine pawns, isn't a position", () => {
		expect(checkFen("QQQQQQQQ/QQQQQQQQ/QQQk4/8/8/8/8/4K3 w - - 0 1")).toMatchObject({ ok: false });
		expect(checkFen("4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1")).toMatchObject({ ok: false });
	});
});

describe("a mate on the board", () => {
	it("Stockfish's score mate 0 is the side that mated's", () => {
		const blackMated = readInfo("info depth 0 score mate 0", true)?.score ?? { cp: 0 };
		expect(winChance(blackMated)).toBe(100);
		expect(formatScore(blackMated)).toBe("#");
	});
});

describe("PGN that reads", () => {
	it("a tag that doesn't read is left out, not the end of the game", () => {
		const read = readPgn('[Event "Club"]\n[Site "The "Hall""]\n[White "A"]\n\n1. e4 e5 *');
		expect(read.ok).toBe(true);
		if (!read.ok) return;
		expect(mainline(read.game.tree).map((node) => node.san)).toEqual(["e4", "e5"]);
		expect(read.game.tags).toMatchObject({ Event: "Club", White: "A" });
	});

	it("a comment before a move that's there already is that move's", () => {
		const read = readPgn("1. e4 e5 ( {Better} 1... e5 2. Nf3 ) *");
		expect(read.ok).toBe(true);
		if (!read.ok) return;
		const [, e5, nf3] = mainline(read.game.tree);
		expect(e5?.comments).toEqual(["Better"]);
		expect(nf3?.comments ?? []).toEqual([]);
	});
});

describe("the tree", () => {
	it("a root that isn't the one the tree names doesn't pass", () => {
		const { tree } = line("e4");
		const root = nodeOf(tree, tree.root);
		const moved: GameTree = { ...tree, nodes: { ...tree.nodes, [tree.root]: { ...root, id: "7" } } };
		expect(verifyTree(moved, 100)).toEqual({ ok: false, reason: "root" });
		const played: GameTree = { ...tree, nodes: { ...tree.nodes, [tree.root]: { ...root, uci: "e2e4" } } };
		expect(verifyTree(played, 100)).toEqual({ ok: false, reason: "root" });
		expect(verifyTree(tree, 100).ok).toBe(true);
	});

	it("undoing a delete puts back the moves deleted, into the tree as it has gone on since", () => {
		const { tree, ids } = line("e4", "e5", "Nf3");
		const deleted = deleteFrom(tree, ids[2] ?? "");
		// Played on meanwhile: a comment on e4, another answer to it.
		const commented = setComment(deleted, ids[1] ?? "", "kept");
		const other = playOn(commented, ids[1] ?? "", "c5");
		if (!other) throw new Error("c5");
		const back = putBack(other.tree, tree, ids[2] ?? "");
		expect(nodeOf(back, ids[1] ?? "").comments).toEqual(["kept"]);
		expect(nodeOf(back, ids[1] ?? "").children).toEqual([ids[2], other.id]);
		expect(nodeOf(back, ids[3] ?? "").san).toBe("Nf3");
		expect(verifyTree(back, 100).ok).toBe(true);
		// Its place is gone, or the move was played there again: nothing to put back.
		const replayed = playOn(deleted, ids[1] ?? "", "e5");
		if (!replayed) throw new Error("e5");
		expect(putBack(replayed.tree, tree, ids[2] ?? "")).toBe(replayed.tree);
	});
});

describe("an import an analysis can hold", () => {
	it("comments, symbols, variations and tags past the limits are joined or cut as they come in", () => {
		const long = "x".repeat(ANALYSIS_COMMENT_MAX + 500);
		const read = readPgn(`[Event "${"E".repeat(300)}"]\n\n1. e4 {a} {b} {c} {d} {${long}} $300 $1 $1 *`);
		expect(read.ok).toBe(true);
		if (!read.ok) return;
		expect(gameTreeSchema.safeParse(read.game.tree).success).toBe(false);
		const tree = fitTree(read.game.tree);
		expect(gameTreeSchema.safeParse(tree).success).toBe(true);
		const [e4] = mainline(tree);
		expect(e4?.comments).toHaveLength(4);
		expect(e4?.nags).toEqual([1]);
		expect(fitTags(read.game.tags).Event).toHaveLength(200);
	});
});

describe("shapes", () => {
	it("a circle is a square alone: drawn again, it goes, and an imported one too", () => {
		const drawn = toggleShape([], { from: "e4", brush: "ink" });
		expect(drawn).toEqual([{ from: "e4", brush: "ink" }]);
		expect(toggleShape([{ from: "e4", to: "e4", brush: "ink" }], { from: "e4", brush: "ink" })).toEqual([]);
		expect(toggleShape(drawn, { from: "e2", to: "e4", brush: "ink" })).toHaveLength(2);
	});
});

describe("text people wrote", () => {
	it("the same words twice are two, each with a key of its own", () => {
		expect(withKeys(["good", "good", "bad"]).map((each) => each.key)).toEqual(["good#0", "good#1", "bad#0"]);
	});

	it("a chess figure is Latin in both languages", () => {
		expect(figure(1710)).toBe("1,710");
	});
});
