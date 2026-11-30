import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SESSION_KEY, SESSION_STALE_MS, type Session } from "@/lib/session";

/**
 * The signed-in session, or null when signed out. The root route's `beforeLoad` puts it in the
 * cache for every request, on the server too, so a component reads it without asking the server.
 * Where it didn't (a section that skips the lookup, the portfolio, decision 0161) the reader gets
 * null and asks for nothing; it needs no router, so a field that checks a permission works anywhere.
 *
 * It names no feature (decision 0318): the session is read by its key, and the router gives the
 * key its `queryFn` (`setQueryDefaults` in src/router.tsx), so a focus or an expiry reads it again.
 */
export function useSession(): Session | null {
	const loaded = useQueryClient().getQueryState(SESSION_KEY)?.dataUpdatedAt;
	// useQuery: the root's beforeLoad loaded it; kept fresh (focus, staleness) only where it did, and never fetched where it didn't.
	const { data } = useQuery<Session | null>({
		queryKey: SESSION_KEY,
		staleTime: SESSION_STALE_MS,
		enabled: Boolean(loaded),
	});
	return data ?? null;
}
