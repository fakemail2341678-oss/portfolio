import { throttle } from "@tanstack/react-pacer/throttler";
import {
	focusManager,
	MutationCache,
	noop,
	type Query,
	QueryCache,
	QueryClient,
	type QueryExecuteOptions,
	type QueryKey,
} from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { isQuietEnding } from "./crud/write-endings";
import { isAppError, isRefusal } from "./errors";
import { captureException } from "./observability/sentry-client";

/** What `queryOptions(...)` produces, as `queryClient.query()` accepts it. */
export type LoaderQueryOptions<TData, TKey extends QueryKey> = QueryExecuteOptions<TData, Error, TData, TData, TKey>;

/**
 * How long each kind of data stays fresh: a read of fresh data is answered from the cache
 * without asking the server (decision 0306). Pass one as a query's `staleTime`.
 */
// learn:start fresh
export const FRESH = {
	/** A page's data, the default: hydration and a quick back-and-forth don't ask again. */
	page: 60_000,
	/** Settings and limits an admin changes rarely (upload limits, the sign-in methods): once per tab. */
	settings: Number.POSITIVE_INFINITY,
} as const;
// learn:end fresh

/**
 * A question asked again every `every` ms while the tab is visible, and when it comes back
 * ("did anything change?": a `rev`, an unread count). Its first answer is the server render's,
 * fresh for a whole interval, so the first load asks for nothing and the first tick waits
 * (decision 0306). Spread it into the query's options.
 */
// learn:start poll
export const poll = (every: number) =>
	({
		refetchInterval: every,
		refetchIntervalInBackground: false,
		refetchOnWindowFocus: "always",
		staleTime: every,
	}) as const;
// learn:end poll

// learn:start failures
/** Toasts load with the first one (sonner stays out of the entry chunk, see the root route). */
const toastRefreshFailed = () => {
	void import("sonner").then(({ toast }) => toast.error(m.error_refresh_failed(), { id: "query-refresh-failed" }));
};

/** The browser's word for a request that never got an answer (Chrome, Firefox, Safari). */
const LOST_CONNECTION = /failed to fetch|networkerror|load failed/i;

/**
 * A bug in the page, not an answer: neither the server's (an AppError), nor a write the user took
 * back or one built on it (the write engine's quiet endings), nor a connection that dropped.
 */
const isBug = (error: Error) =>
	!isAppError(error) && !isQuietEnding(error) && !(error instanceof TypeError && LOST_CONNECTION.test(error.message));

/**
 * What every failed read and write does in the browser, whoever asked (decision 0306): a bug is
 * reported, and a read that failed behind a page already showing its data says so once, since the
 * page keeps the old data. On the server the loader's error reaches the error page and the log.
 */
const onQueryError = (error: Error, query: Query<unknown, unknown, unknown>) => {
	if (typeof window === "undefined") return;
	if (isBug(error)) captureException(error);
	if (query.state.data !== undefined) toastRefreshFailed();
};

const onMutationError = (error: Error) => {
	if (typeof window !== "undefined" && isBug(error)) captureException(error);
};
// learn:end failures

/**
 * Coming back to the tab asks the polls again (`refetchOnWindowFocus`): a burst of switches
 * (alt-tab back and forth) asks once a second at most, the last switch always counted
 * (TanStack Pacer's throttle).
 */
// learn:start focus
const FOCUS_WAIT_MS = 1_000;
let pacedFocus = false;
const paceWindowFocus = () => {
	if (pacedFocus || typeof window === "undefined") return;
	pacedFocus = true;
	focusManager.setEventListener((setFocused) => {
		const settle = throttle(() => setFocused(document.visibilityState === "visible"), {
			wait: FOCUS_WAIT_MS,
			leading: true,
			trailing: true,
		});
		window.addEventListener("visibilitychange", settle, false);
		return () => window.removeEventListener("visibilitychange", settle);
	});
};
// learn:end focus

/**
 * One QueryClient per request on the server (created in getRouter), one per tab
 * in the browser. The SSR integration dehydrates it into the HTML and hydrates it
 * on the client.
 *
 * staleTime > 0 is what stops a refetch right after hydration: data that just
 * arrived from the server is treated as fresh for a minute.
 */
// learn:start client
export const createQueryClient = () => {
	paceWindowFocus();
	return new QueryClient({
		queryCache: new QueryCache({ onError: onQueryError }),
		mutationCache: new MutationCache({ onError: onMutationError }),
		defaultOptions: {
			queries: {
				staleTime: FRESH.page,
				// A refusal (an AppError under 500) is the same answer next time; a lost answer or a 5xx is tried twice more.
				retry: (failureCount, error) => !isRefusal(error) && failureCount < 2,
			},
		},
	});
};
// learn:end client

/**
 * Loader read: the cached data when there is any (fresh or stale), otherwise
 * fetched and awaited. Components then read the same options with
 * `useSuspenseQuery`, which refreshes stale data in the background.
 *
 *   loader: ({ context }) => ensureQuery(context.queryClient, thingQueryOptions(id)),
 *
 * Query 5.104 deprecated `ensureQueryData`; this is its documented replacement
 * (`query()` with `staleTime: "static"`), kept in one place (decision 0111).
 */
// learn:start ensure
export const ensureQuery = <TData, TKey extends QueryKey>(
	queryClient: QueryClient,
	options: LoaderQueryOptions<TData, TKey>,
): Promise<TData> => queryClient.query({ ...options, staleTime: "static" });
// learn:end ensure

/** Starts loading a query without waiting for it or failing on errors (replaces `prefetchQuery`). */
export const prefetch = <TData, TKey extends QueryKey>(
	queryClient: QueryClient,
	options: LoaderQueryOptions<TData, TKey>,
): void => {
	queryClient.query(options).catch(noop);
};

/**
 * Loader body for a list driven by URL search (filters, sort, page).
 *
 * - Entering the route and SSR (`cause` "enter"/"preload"): await the data, so the
 *   page renders complete on the server and on first client navigation.
 * - Changing the search on the same route (`cause` "stay"): only prefetch. The
 *   navigation commits at once, so the URL and the filter controls update without
 *   a pending screen (and without stealing focus from a filter being typed in).
 *   The page keeps showing the previous results, marked busy, until the new ones
 *   arrive: read the data with `useListQuery`.
 */
export function loadList<TData, TKey extends QueryKey>(
	queryClient: QueryClient,
	options: LoaderQueryOptions<TData, TKey>,
	cause: "enter" | "stay" | "preload",
): Promise<unknown> | undefined {
	// learn:start load-list
	if (cause === "stay") {
		prefetch(queryClient, options);
		return undefined;
	}
	return ensureQuery(queryClient, options);
	// learn:end load-list
}
