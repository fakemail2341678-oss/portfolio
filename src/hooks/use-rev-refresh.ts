import { useEffect, useRef } from "react";
import { usePacedRefresh } from "@/hooks/use-paced-refresh";

/**
 * Freshness without websockets (decisions 0209 and 0313): a product polls a `rev`, a counter
 * its server bumps on every change, and this reloads the page's data when the answer moved.
 * `shown` is the rev the page's data was read at, when the loader's answer carries one (a
 * Taskline project); without it, the first answer is the baseline (Kharcha's shell). Revs only
 * go up, so an answer older than what is shown asks for nothing. Bursts are paced
 * (`usePacedRefresh`): the poll, the tab's focus and one's own write may all find the move.
 *
 *   const { data } = useQuery(projectRevQueryOptions(userId, ws, key));
 *   useRevRefresh(data?.rev, () => queryClient.invalidateQueries({ queryKey }), project.rev);
 */
export function useRevRefresh(rev: number | undefined, refresh: () => unknown, shown?: number): void {
	const paced = usePacedRefresh(refresh);
	const seen = useRef<number | undefined>(undefined);
	useEffect(() => {
		if (rev === undefined) return;
		const since = shown ?? seen.current;
		seen.current = rev;
		if (since !== undefined && rev > since) paced();
	}, [rev, shown, paced]);
}
