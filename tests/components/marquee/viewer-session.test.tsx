// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ListButton } from "@/features/marquee/library/components/save-button";
import { useImportLocalProgress } from "@/features/marquee/library/hooks/use-viewer-session";
import { readLocalProgress, saveLocalProgress } from "@/features/marquee/library/lib/local";
import { AppError } from "@/lib/errors";
import { SESSION_KEY, type Session } from "@/lib/session";
import { createDbClient } from "@/lib/tanstack-db";

/**
 * Marquee's sessions (decisions 0236 and 0361): two quick presses start one guest, and the browser's
 * progress is brought in once, not again and again when the server refuses it.
 */
const server = vi.hoisted(() => ({
	anonymous: vi.fn<() => Promise<{ error: null }>>(),
	importMarqueeProgress: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	setMarqueeListed: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
}));
vi.mock("@/lib/auth-client", () => ({ authClient: { signIn: { anonymous: server.anonymous } } }));
vi.mock("@/functions/marquee/library", () => ({
	importMarqueeProgress: server.importMarqueeProgress,
	setMarqueeListed: server.setMarqueeListed,
	getMarqueeSaved: () => Promise.resolve({ watchlist: [], favourite: [], people: [], likes: [], dislikes: [] }),
}));
vi.mock("@/functions/marquee/watch", () => ({}));
vi.mock("@/functions/marquee/profiles", () => ({}));
vi.mock("@/lib/session", async (actual) => ({
	...(await actual<typeof import("@/lib/session")>()),
	refreshAuth: async () => undefined,
}));
vi.mock("@tanstack/react-router", async (actual) => ({
	...(await actual<typeof import("@tanstack/react-router")>()),
	useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const MEMBER: Session = {
	user: { id: "asha", email: "asha@example.com", name: "Asha", role: "user", twoFactorEnabled: false },
	permissions: [],
};

const providers = (session: Session | null) => {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
	});
	client.setQueryData(SESSION_KEY, session);
	const db = createDbClient(client);
	return ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>
			<DbProvider client={db}>{children}</DbProvider>
		</QueryClientProvider>
	);
};
const entry = (duration: number | null) =>
	saveLocalProgress({
		media: "movie",
		id: 550,
		watched: 600,
		duration,
		updatedAt: Date.now(),
		slug: "a-quiet-orbit",
		title: "A Quiet Orbit",
		backdrop: null,
	});

beforeEach(() => {
	window.localStorage.clear();
	for (const fn of Object.values(server)) fn.mockReset();
	server.setMarqueeListed.mockResolvedValue(undefined);
});

describe("saving without a session", () => {
	it("starts one guest for two quick presses, and sends both", async () => {
		let answer: (value: { error: null }) => void = () => {};
		server.anonymous.mockImplementation(
			() =>
				new Promise((resolve) => {
					answer = resolve;
				}),
		);
		render(
			<>
				<ListButton title={{ media: "movie", id: 550, title: "A" }} />
				<ListButton title={{ media: "movie", id: 551, title: "B" }} />
			</>,
			{ wrapper: providers(null) },
		);
		for (const button of screen.getAllByTestId("list-toggle")) fireEvent.click(button);
		await waitFor(() => expect(server.anonymous).toHaveBeenCalled());
		await act(async () => answer({ error: null }));
		await waitFor(() => expect(server.setMarqueeListed).toHaveBeenCalledTimes(2));
		expect(server.anonymous).toHaveBeenCalledTimes(1);
	});
});

describe("the browser's progress, once there's a session", () => {
	it("is sent as the server takes it, and forgotten", async () => {
		entry(0);
		server.importMarqueeProgress.mockResolvedValue({ imported: 1 });
		renderHook(() => useImportLocalProgress(), { wrapper: providers(MEMBER) });
		await waitFor(() => expect(readLocalProgress()).toEqual([]));
		expect(server.importMarqueeProgress).toHaveBeenCalledWith({
			data: { entries: [expect.objectContaining({ id: 550, watched: 600, duration: null })] },
		});
	});

	it("refused, is kept and not sent again and again", async () => {
		entry(1500);
		server.importMarqueeProgress.mockRejectedValue(new AppError("BAD_REQUEST", "no"));
		renderHook(() => useImportLocalProgress(), { wrapper: providers(MEMBER) });
		await waitFor(() => expect(server.importMarqueeProgress).toHaveBeenCalled());
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 300));
		});
		expect(server.importMarqueeProgress).toHaveBeenCalledTimes(1);
		expect(readLocalProgress()).toHaveLength(1);
	});
});
