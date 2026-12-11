import { createFileRoute } from "@tanstack/react-router";
import { ChaalGamePage } from "@/features/chaal/game/components/game-page";
import { chaalHead } from "@/features/chaal/lib/brand";
import { gameSearch } from "@/features/chaal/search";
import { m } from "@/paraglide/messages";

/**
 * /app/chaal/game/$id (noindex): a game on Lichess. The player's own while it's played
 * (the loader reads its first state with their token, and its stream keeps it
 * live); anyone else's while it's played is followed live from Lichess's stream (Task 82,
 * decision 0272); a finished game is its replay (Task 81, decision 0271), for anyone, and
 * with `?practice=` its mistakes on the trainer (Task 54, decision 0480).
 */
export const Route = createFileRoute("/_chaal/app/chaal/game/$id")({
	validateSearch: gameSearch,
	loader: async ({ context, params }) =>
		(await import("@/features/chaal/game/load")).loadGamePage(context.queryClient, Boolean(context.session), params.id),
	head: () => chaalHead(m.chaal_game_title()),
	component: ChaalGamePage,
});
