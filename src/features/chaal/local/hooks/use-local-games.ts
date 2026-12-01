import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useSession } from "@/hooks/use-session";
import { chaalKeys } from "../../keys";
import { forgetSentGames, readBrowserGames, subscribeBrowserGames } from "../lib/browser";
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
	const queryClient = useQueryClient();
	// Kept for the next page when it fails: nothing is lost by trying again.
	const { mutate } = useCrudMutation(
		{
			...chaalLocalMutations.import(),
			onSuccess: async (sent) => {
				// A page open on one of them reads it from the account before this browser forgets it.
				await Promise.all(
					sent.map((game) => queryClient.invalidateQueries({ queryKey: chaalKeys.localGame(game.id) })),
				);
				forgetSentGames(sent);
			},
		},
		{ invalidate: [chaalKeys.localGames()], onFailure: () => {} },
	);
	useEffect(() => {
		if (!signedIn || games.length === 0 || running.current) return;
		running.current = true;
		mutate(undefined, {
			onSettled: () => {
				running.current = false;
			},
		});
	}, [signedIn, games, mutate]);
}
