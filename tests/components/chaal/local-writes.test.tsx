// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { play, START_FEN } from "@/features/chaal/chess/lib/rules";
import { chaalKeys } from "@/features/chaal/keys";
import { chaalLocalGameRows } from "@/features/chaal/local/collection";
import { GameHistory } from "@/features/chaal/local/components/game-history-list";
import { useLocalGame } from "@/features/chaal/local/hooks/use-local-game";
import { forgetSentGames, readBrowserGame, writeBrowserGame } from "@/features/chaal/local/lib/browser";
import { newLocalGame, toRecord } from "@/features/chaal/local/lib/game";
import { type LocalGameSummary, summaryOfRecord } from "@/features/chaal/local/schema";
import { clearChaalLocalData, readLocalPreferences, writeLocalPreferences } from "@/features/chaal/settings/lib/local";
import { DEFAULT_CHAAL_PREFERENCES } from "@/features/chaal/settings/lib/preferences";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";
import { overwriteGetLocale } from "@/paraglide/runtime";

/**
 * Local games on the write engine (decision 0336): the history's delete leaves at once,
 * waits for its Undo window and, refused, comes back with the server's reason; a save of a
 * game being played that the account doesn't take, refused or lost, is kept in this browser
 * for a later page (0265). The functions module is replaced: it imports server code only
 * Start's compiler strips.
 */
const server = vi.hoisted(() => ({
	createChaalLocalGame: vi.fn<(options: { data: { game: unknown } }) => Promise<unknown>>(),
	deleteChaalLocalGame: vi.fn<(options: { data: { id: string } }) => Promise<void>>(),
}));
vi.mock("@/functions/chaal/local-games", () => ({
	createChaalLocalGame: server.createChaalLocalGame,
	deleteChaalLocalGame: server.deleteChaalLocalGame,
	importChaalLocalGames: vi.fn(),
	getChaalLocalGame: vi.fn(),
	// The history read again after a write: the server's, which nothing changed.
	listChaalLocalGames: () => Promise.resolve(GAMES),
}));
vi.mock("@tanstack/react-router", async (actual) => ({
	...(await actual<typeof import("@tanstack/react-router")>()),
	Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const AT = new Date("2026-11-20T10:00:00.000Z");
const RECORD = toRecord(
	newLocalGame({ mode: "board", clock: null, layout: "flip" }, "9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d", AT),
);
const GAMES: LocalGameSummary[] = [
	summaryOfRecord(RECORD, 0),
	summaryOfRecord(
		toRecord(newLocalGame({ mode: "board", clock: null, layout: "flip" }, "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d", AT)),
		0,
	),
];

const client = () =>
	new QueryClient({
		defaultOptions: {
			queries: { gcTime: Number.POSITIVE_INFINITY, staleTime: Number.POSITIVE_INFINITY, retry: false },
		},
	});

beforeEach(() => {
	overwriteGetLocale(() => "en");
	window.localStorage.clear();
	server.createChaalLocalGame.mockReset();
	server.deleteChaalLocalGame.mockReset();
	vi.mocked(toast.error).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("the history's delete", () => {
	it("leaves at once, waits for its Undo window and, refused, comes back with the server's reason", async () => {
		let refuse: (error: Error) => void = () => {};
		server.deleteChaalLocalGame.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		const queryClient = client();
		queryClient.setQueryData(chaalKeys.localGames(), GAMES);
		const db = createDbClient(queryClient);
		await db.collection(chaalLocalGameRows).preload();
		render(
			<QueryClientProvider client={queryClient}>
				<DbProvider client={db}>
					<GameHistory signedIn />
				</DbProvider>
			</QueryClientProvider>,
		);
		expect(screen.getAllByTestId("chaal-history-row")).toHaveLength(2);
		const [first] = screen.getAllByRole("button", { name: /^Delete the game against/ });
		fireEvent.click(first ?? never());
		await waitFor(() => expect(screen.getAllByTestId("chaal-history-row")).toHaveLength(1));
		expect(server.deleteChaalLocalGame).not.toHaveBeenCalled();
		// Leaving the page ends the Undo window: the delete goes now.
		act(() => void window.dispatchEvent(new Event("pagehide")));
		await waitFor(() => expect(server.deleteChaalLocalGame).toHaveBeenCalledWith({ data: { id: RECORD.id } }));
		act(() => refuse(new AppError("FORBIDDEN", "Local games are off")));
		await waitFor(() => expect(screen.getAllByTestId("chaal-history-row")).toHaveLength(2));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});
});

describe("a game's save", () => {
	it.each([
		["refused", new AppError("FORBIDDEN", "Local games are off")],
		["lost", new TypeError("fetch failed")],
	])("%s by the account, is kept in this browser", async (_kind, failure) => {
		server.createChaalLocalGame.mockRejectedValue(failure);
		const wrapper = ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={client()}>{children}</QueryClientProvider>
		);
		const { result } = renderHook(
			() => useLocalGame({ initial: newLocalGame(RECORD_SETUP, RECORD.id, AT), signedIn: true }),
			{
				wrapper,
			},
		);
		// A finished game is saved at once.
		act(() => result.current.resign("white"));
		await waitFor(() => expect(server.createChaalLocalGame).toHaveBeenCalled());
		await waitFor(() => expect(readBrowserGame(RECORD.id)?.status).toBe("ended"));
		expect(toast.error).not.toHaveBeenCalled();
	});

	it("a page that goes keeps the game here first; the account's answer forgets the copy", async () => {
		let answer: () => void = () => {};
		server.createChaalLocalGame.mockImplementation(
			() =>
				new Promise((resolve) => {
					answer = () => resolve(summaryOfRecord(RECORD, 1));
				}),
		);
		const wrapper = ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={client()}>{children}</QueryClientProvider>
		);
		const { result } = renderHook(
			() => useLocalGame({ initial: newLocalGame(RECORD_SETUP, RECORD.id, AT), signedIn: true }),
			{ wrapper },
		);
		act(() => result.current.move(play(START_FEN, "e2e4") ?? never()));
		act(() => {
			window.dispatchEvent(new Event("pagehide"));
		});
		// The call may never be sent: the game is here already.
		expect(readBrowserGame(RECORD.id)?.pgn).toContain("1. e4");
		await waitFor(() => expect(server.createChaalLocalGame).toHaveBeenCalled());
		await act(async () => answer());
		await waitFor(() => expect(readBrowserGame(RECORD.id)).toBeNull());
	});
});

describe("this browser's games, imported", () => {
	it("a copy played on while it was sent stays: only what was sent is forgotten", () => {
		const sent = { ...RECORD, updatedAt: "2026-11-20T10:00:00.000Z" };
		writeBrowserGame({ ...RECORD, updatedAt: "2026-11-20T10:05:00.000Z" });
		forgetSentGames([sent]);
		expect(readBrowserGame(RECORD.id)?.updatedAt).toBe("2026-11-20T10:05:00.000Z");
		forgetSentGames([{ ...RECORD, updatedAt: "2026-11-20T10:05:00.000Z" }]);
		expect(readBrowserGame(RECORD.id)).toBeNull();
	});
});

describe("this browser's preferences, where storage keeps nothing", () => {
	it("a choice lasts until the page closes", () => {
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new DOMException("full", "QuotaExceededError");
		});
		writeLocalPreferences({ ...DEFAULT_CHAAL_PREFERENCES, board: "stone" });
		expect(readLocalPreferences()?.board).toBe("stone");
		clearChaalLocalData();
		expect(readLocalPreferences()).toBeNull();
	});
});

const RECORD_SETUP = { mode: "board", clock: null, layout: "flip" } as const;

function never(): never {
	throw new Error("no delete button");
}
