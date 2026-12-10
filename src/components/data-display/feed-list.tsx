import { useHydrated } from "@tanstack/react-router";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { SearchLink } from "@/components/navigation/search-link";
import { buttonVariants } from "@/components/ui/button";
import type { FeedMore } from "@/hooks/use-feed";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";

/**
 * A feed's rows (the cursor contract, decision 0307), virtualized against the window: only the
 * rows near the screen are in the document, so a feed read a hundred pages deep stays as light
 * as its first page. Rows keep their own height (each is measured), and sit in the page's flow
 * between two spacers, so the list reads the same without JavaScript.
 *
 * - **Server-rendered:** the server and the hydrating render draw every row read so far (the
 *   first page), so the HTML holds them all and the browser takes over without a change.
 * - **"More"** is a link to `?after=<cursor>` (the next page, without JavaScript); with it, a
 *   click adds the next page below and keeps the focus on the button. A feed opened at a cursor
 *   offers "Back to the newest". There is no endless scrolling: the page's end stays reachable.
 * - **For the screen reader,** each row says where it is in the rows read (`aria-posinset`).
 *
 * Read the feed with `useFeed` (src/hooks/use-feed.ts): it gives `items`, `busy` and `more`.
 */
export function FeedList<T>({
	items,
	getKey,
	renderItem,
	estimateSize,
	label,
	more,
	busy = false,
	startedAfter = false,
	className,
}: {
	items: ReadonlyArray<T>;
	getKey: (item: T) => string;
	renderItem: (item: T, index: number) => ReactNode;
	/** A row's usual height in pixels: the space a row not yet drawn takes. */
	estimateSize: number;
	/** The list's accessible name. */
	label: string;
	/** `useFeed`'s `more`: null after the last page. */
	more: FeedMore | null;
	/** A new search is loading: the rows on screen dim. */
	busy?: boolean;
	/** The page was opened at a cursor (`?after=` set): offers a link back to the first page. */
	startedAfter?: boolean;
	className?: string;
}) {
	// The virtualizer is one object for the component's life, so the React Compiler would keep its first rows (TanStack Virtual #736).
	"use no memo";
	const listRef = useRef<HTMLUListElement>(null);
	const hydrated = useHydrated();
	// Where the list starts on the page, the window's scroll counted from there; read after each render, since what is above it (filters, a notice) can grow.
	const [top, setTop] = useState(0);
	useLayoutEffect(() => {
		const list = listRef.current;
		if (list) setTop(list.getBoundingClientRect().top + window.scrollY);
	});
	// The reader may scroll while the page hydrates (a slow phone; WebKit, decision 0407). The hydrating
	// render read the window from the top, and the virtualizer, mounting, scrolled back there. Before its
	// own layout effect (declared below, so it runs after this one), it starts from where the reader is.
	const mounted = useRef(false);
	useLayoutEffect(() => {
		if (mounted.current) return;
		mounted.current = true;
		virtualizer.scrollOffset = window.scrollY;
	});
	const virtualizer = useWindowVirtualizer({
		count: items.length,
		estimateSize: () => estimateSize,
		getItemKey: (index) => {
			const item = items[index];
			return item === undefined ? index : getKey(item);
		},
		overscan: 8,
		scrollMargin: top,
		// The server and the hydrating render see a window as tall as every row, from the top: all rows read so far.
		initialRect: hydrated
			? { width: window.innerWidth, height: window.innerHeight }
			: { width: 0, height: items.length * estimateSize },
		initialOffset: hydrated ? () => window.scrollY : 0,
		// React 19 warns about a flushSync inside a lifecycle method.
		useFlushSync: false,
	});
	const rows = virtualizer.getVirtualItems();
	const margin = virtualizer.options.scrollMargin;
	const first = rows[0];
	const last = rows.at(-1);
	const before = first ? first.start - margin : 0;
	const after = last ? Math.max(0, virtualizer.getTotalSize() - (last.end - margin)) : 0;
	return (
		<div className={cn("flex min-w-0 flex-col gap-4", className)}>
			{startedAfter ? (
				<SearchLink
					patch={{ after: undefined }}
					className="self-start text-primary text-sm underline-offset-4 hover:underline"
				>
					{m.pagination_newest()}
				</SearchLink>
			) : null}
			<ul
				ref={listRef}
				aria-label={label}
				aria-busy={busy || undefined}
				className={cn("min-w-0 divide-y transition-opacity", busy && "opacity-60")}
				style={{ paddingTop: before, paddingBottom: after }}
				data-testid="feed-list"
			>
				{rows.map((row) => {
					const item = items[row.index];
					if (item === undefined) return null;
					return (
						<li
							key={row.key}
							ref={virtualizer.measureElement}
							data-index={row.index}
							aria-setsize={items.length}
							aria-posinset={row.index + 1}
							className="min-w-0"
						>
							{renderItem(item, row.index)}
						</li>
					);
				})}
			</ul>
			{/* learn:start more */}
			{more ? (
				<SearchLink
					patch={{ after: more.after }}
					onClick={(event) => {
						// With JavaScript the next page is added below; the link is for a page without it.
						event.preventDefault();
						if (!more.loading) more.load();
					}}
					aria-busy={more.loading || undefined}
					className={cn(buttonVariants({ variant: "outline" }), "self-center", more.loading && "opacity-60")}
				>
					{more.loading ? m.pagination_loading_more() : m.pagination_more()}
				</SearchLink>
			) : null}
			{/* learn:end more */}
		</div>
	);
}
