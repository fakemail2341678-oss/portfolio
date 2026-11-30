import { useEffect, useRef, useSyncExternalStore } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useSession } from "@/hooks/use-session";
import { chaalKeys } from "../../keys";
import { deleteBrowserGames, readBrowserGames, subscribeBrowserGames } from "../lib/browser";
import { chaalLocalMutations } from "../queries";
import type { LocalGameRecord } from "../types";

const NONE: LocalGameRecord[] = [];
const noGames = () => NONE;

const subscribeNothing = () => () => {};

/** False on the server and while hydrating, then true: what's in this browser can be read. */
export const useHydrated = () =>
	useSyncExternalStore(
		subscribeNothing,
		() => true,
		() => false,
	);

/** This browser's games (none on the server and during hydration, then the stored ones). */
export const useBrowserGames = () => useSyncExternalStore(subscribeBrowserGames, readBrowserGames, noGames);

/**
 * In the frame (decision 0265): when a session appears, this browser's games go to it and
 * are forgotten here once the account has them. A game the server refuses stays in the
 * browser (nothing is lost by trying again on the next page). Through the write hook,
 * waiting and quiet (decision 0336): nothing on the page shows it.
 */
export function useImportLocalGames() {
	const session = useSession();
	const signedIn = Boolean(session);
	const games = useBrowserGames();
	const running = useRef(false);
	// Kept for the next page when it fails: nothing is lost by trying again.
	const { mutate } = useCrudMutation(chaalLocalMutations.import(), {
		invalidate: [chaalKeys.localGames()],
		onFailure: () => {},
	});
	useEffect(() => {
		if (!signedIn || games.length === 0 || running.current) return;
		running.current = true;
		mutate([...games], {
			onSuccess: ({ imported }) => deleteBrowserGames(imported),
			onSettled: () => {
				running.current = false;
			},
		});
	}, [signedIn, games, mutate]);
}
