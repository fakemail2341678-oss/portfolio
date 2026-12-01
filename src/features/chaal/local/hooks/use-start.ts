import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useSession } from "@/hooks/use-session";
import { newId } from "@/lib/crud/write";
import { m } from "@/paraglide/messages";
import { chaalKeys } from "../../keys";
import { chaalLinks } from "../../links";
import { writeBrowserGame } from "../lib/browser";
import { newLocalGame, toRecord } from "../lib/game";
import { chaalLocalMutations } from "../queries";
import type { LocalGameRecord, LocalSetup } from "../types";

/**
 * Starts a local game and opens its page at once (decisions 0265, 0336): the id is made
 * here, and the game is written where it will live: this browser without a session; with
 * one, the page reads it from the cache while the account's write goes out, and a write
 * that fails keeps the game in this browser, which a later page sends to the account.
 */
export function useStartLocalGame() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const session = useSession();
	const signedIn = Boolean(session);
	const save = useCrudMutation(chaalLocalMutations.save(), {
		invalidate: [chaalKeys.localGames()],
		onFailure: (_error, record) => keepInBrowser(record),
	});
	return async (setup: LocalSetup) => {
		const record = toRecord(newLocalGame(setup, newId(), new Date()));
		if (signedIn) {
			queryClient.setQueryData(chaalKeys.localGame(record.id), record);
			save.mutate(record);
		} else if (!keepInBrowser(record)) return;
		await navigate(chaalLinks.local(record.id));
	};
}

/** The game in this browser; says so when the browser can't hold it either. */
function keepInBrowser(record: LocalGameRecord): boolean {
	if (writeBrowserGame(record)) return true;
	toast.error(m.chaal_local_not_started());
	return false;
}
