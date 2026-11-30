import { type InfiniteData, keepPreviousData, type QueryKey, useInfiniteQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import type { LoaderFeedOptions } from "@/lib/list/feed";
import type { CursorPage } from "@/lib/list/paging";

/** Where a feed goes on: the next page's cursor, for `<FeedList>`'s "More" link and its click. */
export type FeedMore = {
	/** The next page's cursor (`?after=`): the link without JavaScript. */
	after: string;
	/** Adds the next page below the rows on screen. */
	load: () => void;
	/** The next page is on its way. */
	loading: boolean;
};

/**
 * Reads a feed loaded with `loadFeed` (src/lib/list/feed.ts; the cursor contract, decision 0307): the
 * rows of every page read so far, `busy` while a new search loads (the old rows stay on screen, as
 * `useListQuery` does), and `more` while there is a next page. `items` is only undefined if
 * nothing was ever loaded.
 */
export function useFeed<TItem, TKey extends QueryKey>(options: LoaderFeedOptions<TItem, TKey>) {
	// useQuery: the loader loaded the first page (loadFeed); a new search keeps the old rows on screen, which a suspense read would replace with the pending page.
	const query = useInfiniteQuery<
		CursorPage<TItem>,
		Error,
		InfiniteData<CursorPage<TItem>, string | undefined>,
		TKey,
		string | undefined
	>({
		...options,
		placeholderData: keepPreviousData,
	});
	const navigating = useRouterState({ select: (state) => state.status === "pending" });
	const pages = query.data?.pages;
	const after = pages?.at(-1)?.nextCursor ?? null;
	const more: FeedMore | null =
		after && !query.isPlaceholderData
			? { after, load: () => void query.fetchNextPage(), loading: query.isFetchingNextPage }
			: null;
	return {
		items: pages?.flatMap((page) => page.items),
		busy: query.isPlaceholderData || navigating,
		error: query.error,
		more,
	};
}
