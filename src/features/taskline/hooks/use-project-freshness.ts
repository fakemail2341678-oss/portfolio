import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRevRefresh } from "@/hooks/use-rev-refresh";
import { tasklineKeys } from "../keys";
import { projectRevQueryOptions } from "../queries";

/**
 * Keeps an open project page fresh without websockets (decision 0209): the project's
 * `rev` is polled every 10 s while the tab is visible, and on focus. When it is past
 * the rev the page's data was read at, everything of the project is read again (the
 * board's collection follows its query), through the core's `useRevRefresh` (0313). The
 * first read is the loader's; this runs in the browser only, after it.
 */
export function useProjectFreshness(userId: string, ws: string, key: string, shownRev: number) {
	const queryClient = useQueryClient();
	// useQuery: the rev poll (0209) over the loader's first read; poll() waits a full interval before its first tick.
	const { data } = useQuery(projectRevQueryOptions(userId, ws, key));
	// The poll, the tab's focus and a write of one's own can all find a moved rev within a second:
	// the project is read again once at once, and once more when they stop.
	useRevRefresh(
		data?.rev,
		() =>
			queryClient.invalidateQueries({
				queryKey: tasklineKeys.project(userId, ws, key),
				// The rev itself was just read: refetching it again would only repeat the question.
				predicate: (query) => query.queryKey.at(-1) !== "rev",
			}),
		shownRev,
	);
}
