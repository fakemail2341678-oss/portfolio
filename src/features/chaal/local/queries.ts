import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	createChaalLocalGame,
	deleteChaalLocalGame,
	getChaalLocalGame,
	importChaalLocalGames,
	listChaalLocalGames,
} from "@/functions/chaal/local-games";
import { deletedAlready } from "@/lib/crud/write-endings";
import { chaalKeys } from "../keys";
import { readBrowserGames } from "./lib/browser";
import type { LocalGameRecord } from "./types";

/**
 * Local games on the account (Task 76): the history and one game. The play hub's loader
 * ensures the history for a session, and a game's page its game; without a session both
 * come from this browser (`browser.ts`) instead.
 */
export const localGamesQueryOptions = () =>
	queryOptions({ queryKey: chaalKeys.localGames(), queryFn: () => listChaalLocalGames() });

export const localGameQueryOptions = (id: string) =>
	queryOptions({
		queryKey: chaalKeys.localGame(id),
		queryFn: () => getChaalLocalGame({ data: { id } }),
		// The page writes the game as it's played; a refetch would only bring back what it sent.
		staleTime: Number.POSITIVE_INFINITY,
		retry: false,
	});

/**
 * Local games' writes, run by the write engine (useCrudMutation, decision 0336). A game is
 * written whole by the id the browser made, so a save sent again changes nothing more; the
 * saves of every game go one at a time (`scope`), so an older one never lands after a newer
 * one, and each is sent at once even offline (`networkMode`): a failure keeps the game in
 * this browser, which a page with the session sends again (decision 0265).
 */
export const chaalLocalMutations = {
	save: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.localGames(), "save"],
			mutationFn: (game: LocalGameRecord) => createChaalLocalGame({ data: { game } }),
			scope: { id: "chaal-local-game-saves" },
			networkMode: "always",
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.localGames(), "delete"],
			mutationFn: (id: string) => deleteChaalLocalGame({ data: { id } }).catch(deletedAlready),
		}),
	/**
	 * This browser's games, once a session exists, as they are when it's sent (a write that
	 * waited for the network sends no old copy): what was sent of those now on the account.
	 */
	import: () =>
		mutationOptions({
			mutationKey: [...chaalKeys.localGames(), "import"],
			mutationFn: async () => {
				const games = readBrowserGames();
				if (games.length === 0) return [];
				const { imported } = await importChaalLocalGames({ data: { games } });
				return games.filter((game) => imported.includes(game.id));
			},
		}),
};
