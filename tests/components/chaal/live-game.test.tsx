// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { play } from "@/features/chaal/chess/lib/rules";
import { type LiveCalls, useLiveGame } from "@/features/chaal/game/hooks/use-live-game";
import { fenOf, liveGameOf, shownMoves } from "@/features/chaal/game/lib/live-game";
import { chaalKeys } from "@/features/chaal/keys";
import type { ChaalChatLine, ChaalGameFull, ChaalGameState } from "@/features/chaal/live/lib/events";
import type { KeepOptions } from "@/features/chaal/live/lib/reader";
import type { GameAction } from "@/features/chaal/play/schema";
import { overwriteGetLocale } from "@/paraglide/runtime";

/**
 * A game on Lichess in the page (PLAN Task 77, decision 0266): the player's move shows at
 * once and goes back when Lichess refuses it, one premove is played when the turn comes,
 * the stream's lines move the game on (a reconnect restates it), and the stream stops when
 * the game is over.
 */

const STATE = (overrides: Partial<ChaalGameState> = {}): ChaalGameState => ({
	moves: [],
	wtime: 600_000,
	btime: 600_000,
	winc: 0,
	binc: 0,
	status: "started",
	winner: null,
	wdraw: false,
	bdraw: false,
	wtakeback: false,
	btakeback: false,
	expiration: null,
	...overrides,
});

const FULL: ChaalGameFull = {
	id: "game1234",
	rated: false,
	speed: "rapid",
	variant: "standard",
	clock: { initial: 600_000, increment: 0 },
	daysPerTurn: null,
	initialFen: null,
	white: { id: "me", name: "Me", title: null, rating: 1500, provisional: false, aiLevel: null, ratingDiff: null },
	black: { id: "them", name: "Them", title: null, rating: 1500, provisional: false, aiLevel: null, ratingDiff: null },
	state: STATE(),
	tournamentId: null,
	createdAt: 0,
};

/** A stream the test drives: what the hook asked for, and a way to send it lines and statuses. */
function fakeStream() {
	const opened: Array<{ url: string; options: KeepOptions; stopped: boolean }> = [];
	const stream = (url: string, options: KeepOptions) => {
		const entry = { url, options, stopped: false };
		opened.push(entry);
		return {
			stop: () => {
				entry.stopped = true;
			},
		};
	};
	const current = () => opened.at(-1);
	return { stream, opened, push: (value: unknown) => act(() => current()?.options.onLine(value)), current };
}

/** The game's calls as the hook takes them (write options, decision 0336), each answered by a mock the test drives. */
const calls = () => {
	const move = vi.fn(async (_input: { id: string; uci: string }) => {});
	const action = vi.fn(async (_input: { id: string; action: GameAction }) => {});
	const chat = vi.fn(async (_input: { id: string; text: string }) => {});
	const options: LiveCalls = {
		move: () => ({ mutationKey: ["test", "move"], mutationFn: move }),
		act: () => ({ mutationKey: ["test", "act"], mutationFn: action }),
		chat: () => ({ mutationKey: ["test", "chat"], mutationFn: chat }),
	};
	return { options, move, act: action, chat };
};

/** The hook below a query client, as on a page: its calls go through the write hook. */
const wrapper = ({ children }: { children: ReactNode }) => (
	<QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => overwriteGetLocale(() => "en"));
afterEach(() => vi.restoreAllMocks());

describe("a game on Lichess", () => {
	it("shows the player's move at once, keeps it when Lichess has it, and takes it back when Lichess refuses one", async () => {
		const fake = fakeStream();
		const api = calls();
		const { result } = renderHook(
			() => useLiveGame({ initial: liveGameOf(FULL, "white", 0), calls: api.options, stream: fake.stream }),
			{ wrapper },
		);
		expect(fake.current()?.url).toBe("/api/chaal/stream/game/game1234");
		act(() => result.current.move(play(result.current.game.startFen, "e2e4") ?? never()));
		expect(shownMoves(result.current.game).map((move) => move.san)).toEqual(["e4"]);
		await waitFor(() => expect(api.move).toHaveBeenCalledWith({ id: "game1234", uci: "e2e4" }, expect.anything()));
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4"] }) });
		expect(result.current.game.pending).toBeNull();
		expect(result.current.game.moves).toHaveLength(1);

		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4", "e7e5"] }) });
		api.move.mockRejectedValueOnce(Object.assign(new Error("illegal"), { code: "BAD_REQUEST" }));
		act(() => result.current.move(play(shownMoves(result.current.game).at(-1)?.fen ?? "", "g1f3") ?? never()));
		expect(shownMoves(result.current.game)).toHaveLength(3);
		await waitFor(() => expect(result.current.game.pending).toBeNull());
		expect(shownMoves(result.current.game)).toHaveLength(2);
	});

	it("a premove is played when the turn comes, if it's legal then", async () => {
		const fake = fakeStream();
		const api = calls();
		const { result } = renderHook(
			() => useLiveGame({ initial: liveGameOf(FULL, "black", 0), calls: api.options, stream: fake.stream }),
			{ wrapper },
		);
		act(() => result.current.setPremove({ from: "e7", to: "e5" }));
		expect(api.move).not.toHaveBeenCalled();
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4"] }) });
		await waitFor(() => expect(api.move).toHaveBeenCalledWith({ id: "game1234", uci: "e7e5" }, expect.anything()));
		expect(result.current.premove).toBeNull();
		// One that isn't legal when the turn comes (the pawn on e5 blocked by e4) is dropped.
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4", "e7e5"] }) });
		act(() => result.current.setPremove({ from: "e5", to: "e4" }));
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4", "e7e5", "g1f3"] }) });
		expect(api.move).toHaveBeenCalledTimes(1);
		expect(result.current.premove).toBeNull();
	});

	it("a premove waits for the opponent's answer: a refused move or a takeback drops it", async () => {
		const fake = fakeStream();
		const api = calls();
		const { result } = renderHook(
			() => useLiveGame({ initial: liveGameOf(FULL, "white", 0), calls: api.options, stream: fake.stream }),
			{ wrapper },
		);
		api.move.mockRejectedValueOnce(Object.assign(new Error("illegal"), { code: "BAD_REQUEST" }));
		act(() => result.current.move(play(result.current.game.startFen, "e2e4") ?? never()));
		act(() => result.current.setPremove({ from: "d2", to: "d4" }));
		await waitFor(() => expect(result.current.game.pending).toBeNull());
		expect(result.current.premove).toBeNull();
		expect(api.move).toHaveBeenCalledTimes(1);

		// White to move at ply 2, premoved; Lichess takes White's move back: the turn it waited for never came.
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4", "e7e5", "g1f3"] }) });
		act(() => result.current.setPremove({ from: "f1", to: "c4" }));
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4", "e7e5"] }) });
		expect(result.current.premove).toBeNull();
		expect(api.move).toHaveBeenCalledTimes(1);
	});

	it("an earlier move's late failure leaves the move made since alone", async () => {
		const fake = fakeStream();
		const api = calls();
		let fail: (error: Error) => void = () => {};
		api.move.mockImplementationOnce(
			() =>
				new Promise<void>((_resolve, reject) => {
					fail = reject;
				}),
		);
		const { result } = renderHook(
			() => useLiveGame({ initial: liveGameOf(FULL, "white", 0), calls: api.options, stream: fake.stream }),
			{ wrapper },
		);
		act(() => result.current.move(play(result.current.game.startFen, "e2e4") ?? never()));
		// Lichess had it after all: the stream says so, and Black answers.
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4", "e7e5"] }) });
		act(() => result.current.move(play(fenOf(result.current.game), "g1f3") ?? never()));
		expect(result.current.game.pending?.uci).toBe("g1f3");
		// Both calls are out: the first one's answer is the one still to come.
		await waitFor(() => expect(api.move).toHaveBeenCalledTimes(2));
		await act(async () => {
			fail(Object.assign(new Error("timed out"), { code: "UPSTREAM_UNAVAILABLE" }));
			// The failure's whole way through the write hook.
			await new Promise((resolve) => setTimeout(resolve, 50));
		});
		expect(result.current.game.pending?.uci).toBe("g1f3");
	});

	it("the chat is kept with what was said before, and read again when the stream opens again", async () => {
		const fake = fakeStream();
		const client = new QueryClient();
		client.setQueryData(chaalKeys.chat("game1234"), [{ room: "player", username: "Them", text: "hi" }]);
		renderHook(
			() => useLiveGame({ initial: liveGameOf(FULL, "white", 0), calls: calls().options, stream: fake.stream }),
			{
				wrapper: ({ children }: { children: ReactNode }) => (
					<QueryClientProvider client={client}>{children}</QueryClientProvider>
				),
			},
		);
		fake.push({ type: "gameFull", game: FULL });
		fake.push({ type: "chatLine", room: "player", username: "Me", text: "good luck" });
		fake.push({ type: "chatLine", room: "spectator", username: "Someone", text: "go" });
		expect(client.getQueryData<ChaalChatLine[]>(chaalKeys.chat("game1234"))?.map((line) => line.text)).toEqual([
			"hi",
			"good luck",
		]);
		expect(client.getQueryState(chaalKeys.chat("game1234"))?.isInvalidated).toBe(false);
		fake.push({ type: "gameFull", game: FULL });
		expect(client.getQueryState(chaalKeys.chat("game1234"))?.isInvalidated).toBe(true);
	});

	it("a reconnect restates the game; the link's state follows the stream, and it stops when the game is over", () => {
		const fake = fakeStream();
		const { result } = renderHook(
			() => useLiveGame({ initial: liveGameOf(FULL, "white", 0), calls: calls().options, stream: fake.stream }),
			{ wrapper },
		);
		act(() => fake.current()?.options.onStatus?.({ state: "open" }));
		expect(result.current.link).toBe("open");
		act(() => fake.current()?.options.onStatus?.({ state: "waiting", retryInMs: 1_000 }));
		expect(result.current.link).toBe("offline");
		expect(result.current.downSince).not.toBeNull();
		fake.push({ type: "gameFull", game: { ...FULL, state: STATE({ moves: ["e2e4", "c7c5"] }) } });
		act(() => fake.current()?.options.onStatus?.({ state: "open" }));
		expect(result.current.game.moves.map((move) => move.san)).toEqual(["e4", "c5"]);
		expect(result.current.downSince).toBeNull();
		fake.push({ type: "gameState", state: STATE({ moves: ["e2e4", "c7c5"], status: "resign", winner: "white" }) });
		expect(fake.opened[0]?.stopped).toBe(true);
	});

	it("actions and chat go to Lichess; a refused one says so and answers false", async () => {
		const fake = fakeStream();
		const api = calls();
		const { result } = renderHook(
			() => useLiveGame({ initial: liveGameOf(FULL, "white", 0), calls: api.options, stream: fake.stream }),
			{ wrapper },
		);
		await act(async () => {
			expect(await result.current.act("draw-offer")).toBe(true);
		});
		expect(api.act).toHaveBeenCalledWith({ id: "game1234", action: "draw-offer" }, expect.anything());
		api.chat.mockRejectedValueOnce(new Error("no"));
		await act(async () => {
			expect(await result.current.sendChat("hi")).toBe(false);
		});
	});
});

function never(): never {
	throw new Error("not a legal move");
}
