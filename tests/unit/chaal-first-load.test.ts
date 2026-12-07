import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTree, playOn } from "@/features/chaal/chess/lib/tree";

/**
 * The loaders that read for Chaal's first paint (decision 0335): the analysis board's
 * explorer for the position it opens on, and a live game's chat. Their server functions are
 * stand-ins, so what is asked, and when, is all that is tested.
 */
// The unit project shares one module graph per worker (isolate: false): a file before this one that
// imported the route tree has Chaal's real queries cached, and they would keep the real server
// functions. Clearing the cache first, as Vitest advises, makes the loaders below meet the stand-ins.
vi.hoisted(() => vi.resetModules());

const calls = vi.hoisted(() => ({
	explorer: vi.fn(async (_: { data: unknown }) => ({ ok: true, data: { opening: null } })),
	analysis: vi.fn(async (_: { data: { id: string } }) => ({}) as unknown),
	liveGame: vi.fn(async (_: { data: { id: string } }) => ({}) as unknown),
	chat: vi.fn(async (_: { data: { id: string } }) => []),
	replay: vi.fn(async (_: { data: { id: string } }) => ({})),
}));

vi.mock("@/functions/chaal/analysis", () => ({
	getChaalExplorer: calls.explorer,
	getChaalCloudEval: vi.fn(),
	getChaalTablebase: vi.fn(),
	importChaalGame: vi.fn(),
}));
vi.mock("@/functions/chaal/analyses", () => ({
	getChaalAnalysis: calls.analysis,
	listChaalAnalyses: vi.fn(),
	updateChaalAnalysis: vi.fn(),
	deleteChaalAnalysis: vi.fn(),
}));
vi.mock("@/features/chaal/play/queries", async () => {
	const { queryOptions } = await import("@tanstack/react-query");
	return {
		liveGameQueryOptions: (id: string) =>
			queryOptions({ queryKey: ["live", id], queryFn: () => calls.liveGame({ data: { id } }) }),
		chatQueryOptions: (id: string) =>
			queryOptions({ queryKey: ["chat", id], queryFn: () => calls.chat({ data: { id } }) }),
	};
});
vi.mock("@/features/chaal/players/queries", async () => {
	const { queryOptions } = await import("@tanstack/react-query");
	return {
		replayQueryOptions: (id: string) =>
			queryOptions({ queryKey: ["replay", id], queryFn: () => calls.replay({ data: { id } }) }),
	};
});

const { loadAnalysisPage } = await import("@/features/chaal/analysis/load");
const { loadGamePage } = await import("@/features/chaal/game/load");

const START = createTree().nodes[createTree().root]?.fen;
const asked = () => calls.explorer.mock.calls.map(([input]) => input.data);

beforeEach(() => {
	for (const call of Object.values(calls)) call.mockClear();
});

describe("the analysis board's first explorer read", () => {
	it("asks for the masters' answer at the position the URL opens on, as the page opens", async () => {
		await loadAnalysisPage(new QueryClient(), { signedIn: false, search: {}, entering: true });
		expect(asked()).toEqual([{ database: "masters", color: "white", fen: START }]);

		const tree = createTree();
		const played = playOn(tree, tree.root, "e2e4");
		await loadAnalysisPage(new QueryClient(), { signedIn: false, search: { moves: "e2e4" }, entering: true });
		expect(asked()[1]).toEqual({
			database: "masters",
			color: "white",
			fen: played?.tree.nodes[played.id]?.fen,
		});
	});

	it("asks nothing as the board moves (the URL follows it) or past the opening", async () => {
		await loadAnalysisPage(new QueryClient(), { signedIn: false, search: { moves: "e2e4" }, entering: false });
		await loadAnalysisPage(new QueryClient(), {
			signedIn: false,
			search: { fen: "8/8/8/4k3/8/8/4K3/8 w - - 0 40" },
			entering: true,
		});
		expect(calls.explorer).not.toHaveBeenCalled();
	});

	it("opens a saved analysis at its start, and reads it only for a session", async () => {
		const tree = createTree("8/8/8/4k3/8/8/4K3/R7 w - - 0 1");
		calls.analysis.mockResolvedValueOnce({ id: "a", tree, tags: {}, orientation: "white" });
		const id = "0190f3a4-0000-7000-8000-000000000000";
		await loadAnalysisPage(new QueryClient(), { signedIn: true, search: { id }, entering: true });
		expect(calls.analysis).toHaveBeenCalledWith({ data: { id } });
		expect(asked()).toEqual([{ database: "masters", color: "white", fen: tree.nodes[tree.root]?.fen }]);

		await loadAnalysisPage(new QueryClient(), { signedIn: false, search: { id }, entering: true });
		expect(calls.analysis).toHaveBeenCalledTimes(1);
	});

	it("leaves a failed read to the page", async () => {
		calls.explorer.mockRejectedValueOnce(new Error("Lichess away"));
		await expect(
			loadAnalysisPage(new QueryClient(), { signedIn: false, search: {}, entering: true }),
		).resolves.toBeUndefined();
	});
});

describe("a live game's chat", () => {
	const live = (aiLevel: number | null, variant = "standard") => ({
		color: "white",
		game: { variant, state: { status: "started" }, white: { aiLevel: null }, black: { aiLevel } },
	});

	it("is read with the game against a person, and not against the AI or for a replay", async () => {
		calls.liveGame.mockResolvedValueOnce(live(null));
		await loadGamePage(new QueryClient(), true, "abcd1234");
		expect(calls.chat).toHaveBeenCalledWith({ data: { id: "abcd1234" } });
		expect(calls.replay).not.toHaveBeenCalled();

		calls.liveGame.mockResolvedValueOnce(live(3));
		await loadGamePage(new QueryClient(), true, "efgh5678");
		expect(calls.chat).toHaveBeenCalledTimes(1);

		await loadGamePage(new QueryClient(), false, "ijkl9012");
		expect(calls.chat).toHaveBeenCalledTimes(1);
		expect(calls.replay).toHaveBeenCalledWith({ data: { id: "ijkl9012" } });
	});

	it("a variant the board doesn't play is the replay's page, even the player's own", async () => {
		calls.liveGame.mockResolvedValueOnce(live(null, "crazyhouse"));
		await loadGamePage(new QueryClient(), true, "mnop3456");
		expect(calls.chat).not.toHaveBeenCalled();
		expect(calls.replay).toHaveBeenCalledWith({ data: { id: "mnop3456" } });
	});
});
