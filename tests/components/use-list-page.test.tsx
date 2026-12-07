// @vitest-environment jsdom
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFeed } from "@/hooks/use-feed";
import { useListPage } from "@/hooks/use-list-page";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { LoaderFeedOptions } from "@/lib/list/feed";
import type { CursorPage, Paged } from "@/lib/list/paging";
import { renderInRouter } from "../utils/render-in-router";

/**
 * The list contract's hooks (src/hooks/use-list-page.ts, use-list-query.ts, use-feed.ts) and
 * `useMediaQuery`: the page size from the URL or the table's preference, a change remembered and
 * written to the URL, a feed's next page appended, the server's answer before the browser's
 * (Part 9 Task 123).
 */

type Row = { id: number };
const pageOf = (input: { q: string; pageSize: number }) =>
	queryOptions({
		queryKey: ["things", "list", input],
		queryFn: async (): Promise<Paged<Row>> => ({
			items: Array.from({ length: Math.min(input.pageSize, 3) }, (_, id) => ({ id })),
			total: 45,
			page: 1,
			pageCount: Math.ceil(45 / input.pageSize),
		}),
	});

function ListProbe({ pageSize }: { pageSize?: number }) {
	const { input, page, pagination } = useListPage({ tableId: "things", search: { q: "", pageSize }, query: pageOf });
	return (
		<div>
			<p>size {input.pageSize}</p>
			<p>rows {page?.items.length ?? "none"}</p>
			<p>pages {pagination?.pageCount ?? "none"}</p>
			<button type="button" onClick={() => pagination?.pageSize?.onChange(50)}>
				Fifty
			</button>
		</div>
	);
}

describe("useListPage", () => {
	it("reads the page at the default size, and remembers a new size in the preferences and the URL", async () => {
		const { preferences, router, user } = await renderInRouter(<ListProbe />, { path: "/things?page=2" });
		expect(screen.getByText("size 20")).toBeTruthy();
		await screen.findByText("pages 3");
		await user.click(screen.getByRole("button", { name: "Fifty" }));
		expect(preferences.state.tables.things?.pageSize).toBe(50);
		await waitFor(() => expect(router.state.location.search).toEqual({ pageSize: 50 }));
	});

	it("takes the URL's page size over the saved one", async () => {
		await renderInRouter(<ListProbe pageSize={10} />);
		expect(screen.getByText("size 10")).toBeTruthy();
		await screen.findByText("pages 5");
	});
});

describe("useFeed", () => {
	const pages: Record<string, CursorPage<Row>> = {
		first: { items: [{ id: 1 }, { id: 2 }], nextCursor: "c2" },
		c2: { items: [{ id: 3 }], nextCursor: null },
	};
	const feed = infiniteQueryOptions({
		queryKey: ["events", "feed"],
		queryFn: async ({ pageParam }: { pageParam: string | undefined }) => pages[pageParam ?? "first"] as CursorPage<Row>,
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (last: CursorPage<Row>) => last.nextCursor ?? undefined,
	}) as LoaderFeedOptions<Row, readonly ["events", "feed"]>;

	function FeedProbe() {
		const { items, more } = useFeed(feed);
		return (
			<div>
				<p>items {items?.map((item) => item.id).join(",") ?? "none"}</p>
				{more ? (
					<button type="button" onClick={more.load}>
						More after {more.after}
					</button>
				) : (
					<p>end</p>
				)}
			</div>
		);
	}

	it("shows the rows read so far, and a More that appends the next page until there is none", async () => {
		const { user } = await renderInRouter(<FeedProbe />);
		await screen.findByText("items 1,2");
		await user.click(screen.getByRole("button", { name: "More after c2" }));
		await screen.findByText("items 1,2,3");
		expect(screen.getByText("end")).toBeTruthy();
	});
});

describe("useMediaQuery", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("follows the browser's answer and its changes", () => {
		let matches = false;
		const listeners = new Set<() => void>();
		vi.stubGlobal("matchMedia", (media: string) => ({
			media,
			get matches() {
				return matches;
			},
			addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
			removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
		}));
		const { result, unmount } = renderHook(() => useMediaQuery("(min-width: 768px)", true));
		expect(result.current).toBe(false);
		matches = true;
		act(() => {
			for (const listener of listeners) listener();
		});
		expect(result.current).toBe(true);
		unmount();
		expect(listeners.size).toBe(0);
	});
});
