import { useEffect, useRef, useSyncExternalStore } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useSession } from "@/hooks/use-session";
import { chaalKeys } from "../../keys";
import {
	forgetBrowserAttempts,
	readBrowserAttempts,
	subscribeBrowserAttempts,
	writeBrowserAttempt,
} from "../lib/browser";
import { chaalPuzzlesMutations } from "../queries";
import type { PuzzleAttempt } from "../schema";

const NONE: PuzzleAttempt[] = [];
const noAttempts = () => NONE;

/** This browser's attempts (none on the server and while hydrating, then the stored ones). */
export const useBrowserAttempts = () => useSyncExternalStore(subscribeBrowserAttempts, readBrowserAttempts, noAttempts);

/**
 * Records a finished puzzle where the player is (decision 0269): on the account with a
 * session, through the write hook (the progress panel reads again), else in this browser.
 * An account write that fails keeps it in the browser, which a later page imports (0336).
 */
export function useRecordAttempt() {
	const session = useSession();
	const signedIn = Boolean(session);
	const record = useCrudMutation(chaalPuzzlesMutations.recordAttempt(), {
		invalidate: [chaalKeys.puzzleProgress()],
		onFailure: (_error, attempt) => writeBrowserAttempt(attempt),
	});
	return (attempt: PuzzleAttempt) => {
		if (signedIn) record.mutate(attempt);
		else writeBrowserAttempt(attempt);
	};
}

/**
 * In the frame: when a session appears, this browser's attempts go to it and are forgotten
 * here once the account has them (nothing is lost by trying again on the next page, so a
 * failure is quiet).
 */
export function useImportPuzzleAttempts() {
	const session = useSession();
	const signedIn = Boolean(session);
	const attempts = useBrowserAttempts();
	const running = useRef(false);
	const { mutate } = useCrudMutation(chaalPuzzlesMutations.importAttempts(), {
		invalidate: [chaalKeys.puzzleProgress()],
		onFailure: () => {},
	});
	useEffect(() => {
		if (!signedIn || attempts.length === 0 || running.current) return;
		running.current = true;
		mutate([...attempts], {
			onSuccess: ({ imported }) => forgetBrowserAttempts(imported),
			onSettled: () => {
				running.current = false;
			},
		});
	}, [signedIn, attempts, mutate]);
}
