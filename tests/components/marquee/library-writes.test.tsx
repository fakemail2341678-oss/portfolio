// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { marqueeLibraryKeys } from "@/features/marquee/keys";
import { marqueeContinueRows, marqueeProgressRows, marqueeSavedRows } from "@/features/marquee/library/collection";
import { ContinueRail } from "@/features/marquee/library/components/continue-rail";
import { ListButton } from "@/features/marquee/library/components/save-button";
import { MarkButton } from "@/features/marquee/library/components/title-progress-button";
import { SavedContext, useLiveSaved } from "@/features/marquee/library/hooks/use-saved";
import { useTitleProgress } from "@/features/marquee/library/hooks/use-title-progress";
import type { ContinueRailData, SavedState, TitleProgressData } from "@/features/marquee/library/types";
import { marqueeInboxRows } from "@/features/marquee/schedule/collection";
import { MarqueeBell } from "@/features/marquee/schedule/components/bell-menu";
import type { InboxData } from "@/features/marquee/schedule/types";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { SESSION_KEY, type Session } from "@/lib/session";
import { createDbClient } from "@/lib/tanstack-db";

/**
 * Marquee's library writes on the write engine (decision 0333): + My List shows at once and,
 * refused, goes back with a toast; a lost answer keeps it on and sends the same write again; a
 * mark ticks its episode before the server answers; Continue's Remove takes the card off at
 * once and waits for its Undo window; opening the bell marks what it shows read, the count
 * going at once. The functions modules are replaced: they import server code only Start's
 * compiler strips.
 */
const server = vi.hoisted(() => ({
	setMarqueeListed: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	setMarqueeWatched: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	removeMarqueeContinue: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	setMarqueeInboxRead: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
}));
vi.mock("@/functions/marquee/library", () => ({
	setMarqueeListed: server.setMarqueeListed,
	setMarqueeWatched: server.setMarqueeWatched,
	removeMarqueeContinue: server.removeMarqueeContinue,
	// The reads a write refreshes answer as the server would, with what nothing changed.
	getMarqueeSaved: () => Promise.resolve({ watchlist: [], favourite: [], people: [], likes: [], dislikes: [] }),
	getMarqueeTitleProgress: () => Promise.resolve({ cta: null, share: null, episodes: [] }),
	getMarqueeContinue: () => new Promise(() => {}),
}));
vi.mock("@/functions/marquee/alerts", () => ({
	setMarqueeInboxRead: server.setMarqueeInboxRead,
	getMarqueeInbox: () => new Promise(() => {}),
}));
vi.mock("@/functions/marquee/profiles", () => ({}));
vi.mock("@/functions/marquee/watch", () => ({}));
vi.mock("@/functions/marquee/schedule", () => ({}));
vi.mock("@tanstack/react-router", async (actual) => ({
	...(await actual<typeof import("@tanstack/react-router")>()),
	useRouter: () => ({ invalidate: vi.fn() }),
	useNavigate: () => vi.fn(),
	Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const SESSION: Session = {
	user: { id: "asha", email: "asha@example.com", name: "Asha", role: "user", twoFactorEnabled: false },
	permissions: [],
};
const TITLE = { media: "movie" as const, id: 550, title: "A Quiet Orbit" };
const SERIES = { media: "tv" as const, id: 1399, slug: "the-long-night" };
const SAVED: SavedState = { watchlist: [], favourite: [], people: [], likes: [], dislikes: [] };
const PROGRESS: TitleProgressData = { cta: null, share: null, episodes: [] };
const CONTINUE: ContinueRailData = {
	imageBase: "https://image.example/",
	items: [
		{
			media: "movie",
			id: 550,
			slug: "a-quiet-orbit",
			title: "A Quiet Orbit",
			backdrop: null,
			poster: null,
			cta: { kind: "resume", season: null, episode: null, left: 20, share: 0.5 },
			share: 0.5,
		},
	],
};
const INBOX: InboxData = {
	imageBase: "https://image.example/",
	unread: 2,
	items: ["01968a3e-7c00-7000-8000-00000000000a", "01968a3e-7c00-7000-8000-00000000000b"].map((id, at) => ({
		id,
		tmdbId: 1399,
		slug: "the-long-night",
		title: "The Long Night",
		poster: null,
		season: 1,
		episode: at + 1,
		lastEpisode: at + 1,
		createdAt: "2026-11-20T10:00:00.000Z",
		read: false,
	})),
};

/** The frame's half: what the profile saved, worked out once and handed down. */
function Saved({ children }: { children: ReactNode }) {
	return <SavedContext value={useLiveSaved()}>{children}</SavedContext>;
}

/** A title page's marks: the progress it reads, and one episode's mark. */
function Episode() {
	const progress = useTitleProgress(SERIES);
	const own = progress.episodes.find((each) => each.season === 1 && each.episode === 2);
	return (
		<>
			<output data-testid="episode-state">{own?.finished ? "finished" : "not yet"}</output>
			<MarkButton
				title={SERIES}
				target={{ scope: "episode", season: 1, episode: 2 }}
				watched={own?.finished ?? false}
			/>
		</>
	);
}

const setup = async (children: ReactNode) => {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { gcTime: Number.POSITIVE_INFINITY, staleTime: Number.POSITIVE_INFINITY, retry: false },
		},
	});
	// The router gives the session's key its read (decision 0318); here it is the signed-in one.
	queryClient.setQueryDefaults(SESSION_KEY, { queryFn: () => SESSION });
	queryClient.setQueryData(SESSION_KEY, SESSION);
	queryClient.setQueryData(marqueeLibraryKeys.saved(), SAVED);
	queryClient.setQueryData(marqueeLibraryKeys.title("en", SERIES.media, SERIES.id), PROGRESS);
	queryClient.setQueryData(marqueeLibraryKeys.continue("en"), CONTINUE);
	queryClient.setQueryData(marqueeLibraryKeys.inbox("en"), INBOX);
	const db = createDbClient(queryClient);
	await db.collection(marqueeSavedRows).preload();
	await db.collection(marqueeContinueRows).preload();
	await db.collection(marqueeInboxRows).preload();
	await db.collection(marqueeProgressRows("en", SERIES.media, String(SERIES.id))).preload();
	render(
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>
				<Saved>{children}</Saved>
			</DbProvider>
		</QueryClientProvider>,
	);
};

const sent = (stub: (typeof server)["setMarqueeListed"], call = 0) =>
	(stub.mock.calls[call]?.[0] as { data: unknown } | undefined)?.data;

beforeEach(() => {
	for (const stub of Object.values(server)) stub.mockClear();
	server.setMarqueeListed.mockReset();
	server.setMarqueeWatched.mockReset();
	server.removeMarqueeContinue.mockReset();
	server.setMarqueeInboxRead.mockReset();
	vi.mocked(toast.error).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("+ My List", () => {
	it("shows at once and, refused, goes back with the server's reason", async () => {
		let refuse: (error: Error) => void = () => {};
		server.setMarqueeListed.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		await setup(<ListButton title={TITLE} />);
		const button = screen.getByTestId("list-toggle");
		expect(button).toHaveAttribute("aria-pressed", "false");
		fireEvent.click(button);
		await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
		expect(sent(server.setMarqueeListed)).toEqual({ media: "movie", id: 550, kind: "watchlist", on: true });
		act(() => refuse(new AppError("FORBIDDEN", "Not for this profile")));
		await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("stays on after a lost answer and sends the same write again", async () => {
		server.setMarqueeListed.mockRejectedValueOnce(new TypeError("fetch failed")).mockReturnValue(new Promise(() => {}));
		await setup(<ListButton title={TITLE} />);
		const button = screen.getByTestId("list-toggle");
		fireEvent.click(button);
		await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
		// The engine's first wait is a second; the button stays on meanwhile.
		await waitFor(() => expect(server.setMarqueeListed).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(sent(server.setMarqueeListed, 1)).toEqual(sent(server.setMarqueeListed, 0));
		expect(button).toHaveAttribute("aria-pressed", "true");
		expect(toast.error).not.toHaveBeenCalled();
	});
});

describe("a mark", () => {
	it("ticks its episode before the server answers", async () => {
		server.setMarqueeWatched.mockReturnValue(new Promise(() => {}));
		await setup(<Episode />);
		expect(screen.getByTestId("episode-state")).toHaveTextContent("not yet");
		fireEvent.click(screen.getByTestId("mark-episode"));
		await waitFor(() => expect(screen.getByTestId("episode-state")).toHaveTextContent("finished"));
		expect(server.setMarqueeWatched.mock.calls[0]?.[0]).toMatchObject({
			data: { media: "tv", id: 1399, scope: "episode", season: 1, episode: 2, watched: true },
		});
	});
});

describe("Continue watching's Remove", () => {
	it("takes the card off at once and sends nothing until its Undo window ends", async () => {
		await setup(<ContinueRail imageBase={CONTINUE.imageBase} />);
		expect(screen.getAllByTestId("continue-remove")).toHaveLength(1);
		fireEvent.click(screen.getByTestId("continue-remove"));
		await waitFor(() => expect(screen.queryByTestId("continue-remove")).toBeNull());
		expect(server.removeMarqueeContinue).not.toHaveBeenCalled();
	});
});

describe("the bell", () => {
	it("marks what it shows read as it opens, the count going at once", async () => {
		server.setMarqueeInboxRead.mockReturnValue(new Promise(() => {}));
		await setup(<MarqueeBell />);
		expect(screen.getByTestId("marquee-bell-count")).toHaveTextContent("2");
		fireEvent.click(screen.getByTestId("marquee-bell"));
		await waitFor(() => expect(screen.queryByTestId("marquee-bell-count")).toBeNull());
		expect(server.setMarqueeInboxRead.mock.calls[0]?.[0]).toEqual({
			data: { ids: INBOX.items.map((item) => item.id) },
		});
	});
});
