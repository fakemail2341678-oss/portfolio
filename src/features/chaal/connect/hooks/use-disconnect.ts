import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { m } from "@/paraglide/messages";
import { chaalKeys } from "../../keys";
import { chaalMutations } from "../../queries";

/**
 * Disconnecting Lichess, after asking (the account menu, the settings page and the admin's
 * lab). It revokes the token, so it waits for the server (PLAN 15.6: credentials), through
 * the write hook (decision 0336).
 */
export function useDisconnectLichess() {
	const confirm = useConfirm();
	// What Lichess told the connection goes with it: what the puzzles, the hub, players, teams and studies showed of it.
	const disconnect = useCrudMutation(chaalMutations.disconnect(), {
		invalidate: [
			chaalKeys.connection(),
			chaalKeys.puzzleProgress(),
			chaalKeys.challenges(),
			chaalKeys.following(),
			chaalKeys.myTeams(),
			chaalKeys.myStudies(),
		],
	});
	const ask = async () => {
		const confirmed = await confirm({
			title: m.chaal_disconnect_title(),
			description: m.chaal_disconnect_description(),
			confirmLabel: m.chaal_disconnect(),
			destructive: true,
		});
		if (confirmed) disconnect.mutate(undefined, { onSuccess: () => toast.success(m.chaal_disconnected()) });
	};
	return { ask, pending: disconnect.isPending };
}
