// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveLocalProgress } from "@/features/marquee/library/lib/local";
import { UpNext } from "@/features/marquee/player/components/watch-panel";
import { useWatchPlayer } from "@/features/marquee/player/hooks/use-watch-player";
import type { WatchPageData, WatchSource } from "@/features/marquee/player/lib/watch-types";
import { SESSION_KEY } from "@/lib/session";

/**
 * The watch page's player on its own (decisions 0236 and 0361): where a visitor's episode starts,
 * what the end and a rewind do to Up next, a server that fails more than once, the offer to switch,
 * and a countdown that waits while the player is paused.
 */
vi.mock("@/functions/marquee/watch", () => ({ recordMarqueePlay: async () => undefined }));
vi.mock("@/functions/marquee/library", () => ({ setMarqueeProgress: async () => ({ saved: true }) }));
vi.mock("@/functions/marquee/catalog", () => ({}));
vi.mock("@/functions/marquee/profiles", () => ({}));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", async (actual) => ({
	...(await actual<typeof import("@tanstack/react-router")>()),
	useNavigate: () => navigate,
	Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

type Data = Extract<WatchPageData, { configured: true }>;

const source = (id: string): WatchSource => ({
	id,
	name: { en: `Server ${id}`, ne: "" },
	url: `/marquee/api/${id}/tv/7/1/1?start={start}`,
	origins: [],
	adapter: "marquee",
	sandbox: "none",
	adaptive: false,
	needsClick: false,
	autoFallback: true,
	cdnGroup: null,
	deadlineMs: 15_000,
	quality: null,
});

const DATA: Data = {
	configured: true,
	imageBase: "https://img.test",
	title: {
		media: "tv",
		id: 7,
		slug: "the-long-night",
		title: "The Long Night",
		year: 2020,
		backdrop: null,
		poster: null,
		overview: "",
	},
	episode: { season: 1, episode: 1, name: "One", still: null },
	previous: null,
	next: { season: 1, episode: 2 },
	seasons: [{ number: 1, name: "Season 1", poster: null, year: 2020, episodes: 8 }],
	playback: "on",
	sources: [source("a"), source("b")],
	order: { ok: ["a", "b"], slow: ["a", "b"] },
	resume: null,
	autoplay: true,
	party: false,
	trailer: null,
};

const wrapper = ({ children }: { children: ReactNode }) => {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
	});
	client.setQueryData(SESSION_KEY, null);
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};
const player = (data: Data = DATA) => renderHook(() => useWatchPlayer(data, { current: null }), { wrapper }).result;
const local = (watched: number) =>
	saveLocalProgress({
		media: "tv",
		id: 7,
		season: 1,
		episode: 1,
		watched,
		duration: 1500,
		updatedAt: Date.now(),
		slug: "the-long-night",
		title: "The Long Night",
		backdrop: null,
	});

beforeEach(() => {
	window.localStorage.clear();
	vi.mocked(toast).mockClear();
	navigate.mockClear();
});
afterEach(() => {
	vi.useRealTimers();
});

describe("where a visitor's episode starts", () => {
	it("is where they left it, 30 s earlier; one they finished starts over", () => {
		local(600);
		expect(player().current.src).toBe("/marquee/api/a/tv/7/1/1?start=570");
		local(1500);
		expect(player().current.src).toBe("/marquee/api/a/tv/7/1/1?start=0");
	});
});

describe("the end", () => {
	it("is taken back by seeking before it, so nothing follows a scene watched again", () => {
		const result = player();
		act(() => result.current.onEvent({ kind: "ready", duration: 1500 }));
		act(() => result.current.onEvent({ kind: "position", position: 1499, duration: 1500 }));
		act(() => result.current.onEvent({ kind: "ended" }));
		expect(result.current.nearEnd).toBe(true);
		act(() => result.current.onEvent({ kind: "seeked", position: 600 }));
		expect(result.current.ended).toBe(false);
		expect(result.current.nearEnd).toBe(false);
	});
});

describe("a server that fails", () => {
	it("moves on once, and the picked one says so once, however often it says it failed", () => {
		window.localStorage.setItem("pd_server", "a");
		const result = player();
		act(() => result.current.onEvent({ kind: "failed", reason: "x" }));
		act(() => result.current.onEvent({ kind: "failed", reason: "x" }));
		expect(toast).toHaveBeenCalledTimes(1);
		expect(result.current.source?.id).toBe("a");
	});

	it("offers another that can really be taken, though the offer was made renders ago", () => {
		vi.useFakeTimers();
		const result = player();
		// From a to b; b doesn't start by its deadline, and a is offered.
		act(() => result.current.choose("b"));
		act(() => vi.advanceTimersByTime(15_001));
		const options = vi.mocked(toast).mock.calls.at(-1)?.[1] as { action?: { onClick: () => void } } | undefined;
		expect(options?.action).toBeDefined();
		act(() => options?.action?.onClick());
		expect(result.current.source?.id).toBe("a");
		expect(result.current.picked).toBe("a");
	});
});

describe("Up next", () => {
	it("waits while the player is paused, and goes on when it plays", () => {
		vi.useFakeTimers();
		const upNext = (paused: boolean) => (
			<UpNext data={DATA} next={{ season: 1, episode: 2 }} paused={paused} onCancel={() => {}} />
		);
		const { rerender } = render(upNext(true), { wrapper });
		act(() => vi.advanceTimersByTime(30_000));
		expect(screen.getByTestId("up-next-countdown").textContent).toContain("10");
		expect(navigate).not.toHaveBeenCalled();
		rerender(upNext(false));
		for (let second = 0; second < 11; second += 1) act(() => vi.advanceTimersByTime(1_000));
		expect(navigate).toHaveBeenCalledTimes(1);
	});
});
