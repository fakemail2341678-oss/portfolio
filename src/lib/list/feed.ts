import {
	type InfiniteData,
	infiniteQueryOptions,
	noop,
	type QueryClient,
	type QueryKey,
	type UseInfiniteQueryOptions,
} from "@tanstack/react-query";
import type { CursorPage } from "./paging";

/**
 * A feed's reads (the cursor contract, decision 0307): its query options and its loader. Apart
 * from src/lib/query.ts, which every page loads, so only a page with a feed carries them.
 */

/** What `feedQueryOptions(...)` produces: the pages of a feed, by cursor, for `loadFeed` and `useFeed`. */
export type LoaderFeedOptions<TItem, TKey extends QueryKey> = UseInfiniteQueryOptions<
	CursorPage<TItem>,
	Error,
	InfiniteData<CursorPage<TItem>, string | undefined>,
	TKey,
	string | undefined
>;

/**
 * A feed's query (the cursor contract, `feedSchema`; decision 0307): the pages of `read`, the
 * first one from the search's `after` (a link without JavaScript can start there), each next one
 * from the last page's `nextCursor`. The key is the whole search, `after` included.
 *
 *   export const eventFeedQueryOptions = (search: EventFeedSearch) =>
 *     feedQueryOptions({ queryKey: eventKeys.feed(search), search, read: (data) => listEvents({ data }) });
 */
// learn:start options
export const feedQueryOptions = <TItem, TKey extends QueryKey, TSearch extends { after?: string | undefined }>({
	queryKey,
	search,
	read,
}: {
	queryKey: TKey;
	search: TSearch;
	read: (input: TSearch) => Promise<CursorPage<TItem>>;
}): LoaderFeedOptions<TItem, TKey> =>
	infiniteQueryOptions<
		CursorPage<TItem>,
		Error,
		InfiniteData<CursorPage<TItem>, string | undefined>,
		TKey,
		string | undefined
	>({
		queryKey,
		queryFn: ({ pageParam }) => read({ ...search, after: pageParam }),
		initialPageParam: search.after,
		getNextPageParam: (last) => last.nextCursor ?? undefined,
	});
// learn:end options

/**
 * Loader body for a feed: `loadList`'s rules (awaited when entering and on the server, only
 * started when the search changes on the page, so the old rows stay while the new ones load).
 * Read it with `useFeed` (src/hooks/use-feed.ts).
 */
// learn:start load
export function loadFeed<TItem, TKey extends QueryKey>(
	queryClient: QueryClient,
	options: LoaderFeedOptions<TItem, TKey>,
	cause: "enter" | "stay" | "preload",
): Promise<unknown> | undefined {
	if (cause === "stay") {
		queryClient.infiniteQuery(options).catch(noop);
		return undefined;
	}
	return queryClient.infiniteQuery({ ...options, staleTime: "static" });
}
// learn:end load
