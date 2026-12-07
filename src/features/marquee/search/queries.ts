import { queryOptions } from "@tanstack/react-query";
import { getMarqueeDiscover, getMarqueeSearch, getMarqueeSuggest } from "@/functions/marquee/search";
import type { Locale } from "@/paraglide/runtime";
import { marqueeKeys } from "../keys";
import type { DiscoverSearch, SearchPageSearch } from "../search";

/**
 * Search and Discover reads (Task 66). Loaders and the overlay import this module with
 * `await import()` or `lazy()` (0194), so its server-function stubs stay out of every page.
 */

/** The server caches searches for 10 minutes; a tab reuses an answer for 5. */
const SEARCH_STALE = 5 * 60_000;
/** Discover is a list: the server caches it for an hour. */
const DISCOVER_STALE = 10 * 60_000;

export const marqueeSearchQueryOptions = (locale: Locale, search: SearchPageSearch) =>
	queryOptions({
		queryKey: marqueeKeys.search(locale, search.q, search.tab, search.page),
		queryFn: () => getMarqueeSearch({ data: { ...search, locale } }),
		staleTime: SEARCH_STALE,
	});

export const marqueeSuggestQueryOptions = (locale: Locale, q: string) =>
	queryOptions({
		queryKey: marqueeKeys.suggest(locale, q),
		queryFn: () => getMarqueeSuggest({ data: { q, locale } }),
		staleTime: SEARCH_STALE,
		// A refusal (the caller's search limit) is shown, not retried.
		retry: false,
	});

export const marqueeDiscoverQueryOptions = (locale: Locale, filters: DiscoverSearch) =>
	queryOptions({
		queryKey: marqueeKeys.discover(locale, filters),
		queryFn: () => getMarqueeDiscover({ data: { ...filters, locale } }),
		staleTime: DISCOVER_STALE,
	});
