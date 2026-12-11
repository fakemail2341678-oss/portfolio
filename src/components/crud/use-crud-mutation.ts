import { useOptionalDbClient } from "@tanstack/react-db";
import {
	type MutationFunctionContext,
	type QueryKey,
	type UseMutationOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "@/components/errors/error-page";
import { isStaleError } from "@/lib/concurrency";
import type { KeepWrite } from "@/lib/crud/outbox";
import {
	chainVersion,
	failureKind,
	inOrder,
	type OpenChange,
	openChange,
	previousAnswer,
	RETRY,
	type RetryPolicy,
	sendWithRetry,
} from "@/lib/crud/write";
import { isQuietEnding, WriteDiscarded, WriteDropped } from "@/lib/crud/write-endings";
import { markWrite } from "@/lib/crud/write-marks";
import { m } from "@/paraglide/messages";
import { UNDO_MS, undoToast } from "./undo-toast";

/** What useCrudMutation adds to a feature's mutationOptions. */
// learn:start options
export type CrudWriteOptions<TVariables> = {
	/** Refreshed after the write, success or not: usually the feature's `[keys.all]`. */
	invalidate: ReadonlyArray<QueryKey>;
	/**
	 * Changes the list's collection as the write will (`insertRows`, `updateRows`, `deleteRows`):
	 * it shows at once and stays until the server has answered. Needs `<DbScope>` above (the
	 * admin layout). A write with a change is tried again after an unknown failure, so it must
	 * be safe to repeat: a create sends the client's id (`newId`), an edit its version.
	 */
	optimistic?: (variables: TVariables) => void;
	/** Right after the change shows, before the server answers: close the form, leave the page. */
	onChange?: (variables: TVariables) => void;
	/** Makes the write undoable: the toast's text ("“X” deleted."). The write is sent when the Undo window ends. */
	undo?: (variables: TVariables) => string;
	/**
	 * Replaces the toast for a failure that ends the write: a refusal, or an unknown failure
	 * of a write with nothing on screen to mark. A form shows it on its fields.
	 */
	onFailure?: (error: Error, variables: TVariables) => void;
	/** How unknown failures are tried again (tests and the examples shorten it). */
	retry?: RetryPolicy;
	/**
	 * Keeps a shown create on this device until it ends (`keepCreate`, src/lib/crud/outbox.ts):
	 * sent from the next page if this one goes away first, offline or not (Kharcha's, decision 0474).
	 */
	outbox?: KeepWrite<TVariables>;
};
// learn:end options

/**
 * The one write hook (docs/guides/state.md, "Writes"; decisions 0173, 0294, 0304): the
 * feature's `mutationOptions` (queries.ts: a key and the server function) run through the
 * write engine (src/lib/crud/write.ts), which implements state.md, "Which writes are optimistic":
 *
 * - `optimistic`: the change shows at once, on every page of the list, marked "saving";
 * - one write at a time per row, held until the lists are read again, and an edit queued
 *   behind another sends the version that one returned, so fast edits chain instead of
 *   conflicting;
 * - *refused* (the server said no): the rows go back at once and a toast says why (a stale
 *   CONFLICT offers to reload), or `onFailure` shows it (a form, on its fields);
 * - *unknown* (the network, a 5xx): the change stays, the write is tried again with backoff
 *   (and waits while offline); after the last try the row is marked failed, and a toast and
 *   the row offer Retry and Discard;
 * - `undo`: the change shows with an Undo toast and is sent only when the window ends;
 * - afterwards, whatever happened, `invalidate` refreshes totals, other pages and filter
 *   options; the change ends only once that read is in, so the rows never flick back.
 *
 *   const rows = useCrudCollection(projectRows);
 *   const remove = useCrudMutation(projectMutations.delete(), {
 *     invalidate: [projectKeys.all],
 *     optimistic: (ids) => deleteRows(rows, ids),
 *     undo: (ids) => deletedMessage(rows, ids, (row) => row.title),
 *   });
 *
 * A write with no `optimistic` waits for the server and is not tried again (nothing shows
 * meanwhile, and only optimistic writes are known to be safe to repeat). Forms go through
 * useCrudForm, which uses this hook.
 */
// learn:start hook
export function useCrudMutation<TData, TVariables>(
	options: Omit<UseMutationOptions<TData, Error, TVariables>, "onMutate" | "onError" | "onSettled">,
	{ invalidate, optimistic, onChange, undo, onFailure, retry = RETRY, outbox }: CrudWriteOptions<TVariables>,
) {
	const queryClient = useQueryClient();
	const db = useOptionalDbClient();
	const refresh = () => Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
	const write = options.mutationFn;

	/** Sends the write once its rows are free; after the last try of a shown change, waits for Retry or Discard. */
	const send = async (
		variables: TVariables,
		context: MutationFunctionContext,
		change: OpenChange | undefined,
		mark: ReturnType<typeof markWrite> | undefined,
	): Promise<TData> => {
		if (!write) throw new Error("useCrudMutation: the mutation options have no mutationFn");
		return inOrder(change?.rows ?? [], async () => {
			for (;;) {
				// An earlier write on these rows was refused or discarded: this one was built on it.
				if (change?.undone) throw new WriteDropped();
				// One row, in one collection or several (each holds its own queue of answers): the
				// newest version any of them was given.
				const oneRow = change?.ids.length === 1;
				const sent = oneRow
					? change.rows.reduce((each, row) => chainVersion(each, previousAnswer(row)), variables)
					: variables;
				if (!change) return write(sent, context);
				try {
					const data = await sendWithRetry(() => write(sent, context), retry);
					// Still holding the rows (decision 0305): a write on them that starts before the
					// lists are read again queues behind this one and sends the version it returned,
					// instead of the one its page still shows.
					await refresh();
					return data;
				} catch (error) {
					if (!mark || failureKind(error) === "refused") throw error;
					if ((await failed(error, mark)) === "discard") throw new WriteDiscarded(error);
					mark.saving();
				}
			}
		});
	};

	return useMutation({
		...options,
		// An optimistic write waits for the network itself: Query must not hold it back (the change
		// would not show). A waiting write keeps Query's pause while offline.
		...(optimistic ? { networkMode: "always" as const } : {}),
		mutationFn: async (variables, context) => {
			// Before the change: a deleted row's label is still there.
			const message = undo?.(variables);
			let change: OpenChange | undefined;
			if (optimistic) {
				if (!db) throw new Error("useCrudMutation: an optimistic write needs <DbScope> above it");
				change = openChange(db, () => optimistic(variables));
			}
			// The rows say "saving" from the moment they change until the change ends.
			const mark = change && change.rows.length > 0 ? markWrite(change.rows, change.created) : undefined;
			if (change) onChange?.(variables);
			// The kept copy of a shown create: deleted when this write ends, sent later if the page goes first.
			const kept = change && outbox ? await outbox(variables) : undefined;
			try {
				if (message !== undefined && !(await undoWindow(message))) throw new WriteDiscarded();
				// Awaited (a shown change's inside `send`, a waiting write's here), so `mutateAsync` (and
				// a call's own onSuccess) wait for the fresh lists, and the change is dropped only once
				// the server's rows are there.
				const data = await send(variables, context, change, mark);
				if (!change) await refresh();
				change?.keep();
				return data;
			} catch (error) {
				change?.undo();
				await refresh();
				throw error;
			} finally {
				mark?.done();
				void kept?.end();
			}
		},
		onError: (error, variables) => {
			if (isQuietEnding(error)) return;
			if (onFailure) {
				onFailure(error, variables);
			} else if (isStaleError(error)) {
				toast.error(m.form_stale_title(), {
					description: errorMessage(error),
					action: { label: m.form_stale_reload(), onClick: () => void refresh() },
				});
			} else {
				toast.error(m.common_toast_failed(), { description: errorMessage(error) });
			}
		},
	});
}
// learn:end hook

/**
 * A shown change whose last try failed: the row is marked failed, and a toast that stays
 * offers the same Retry and Discard as the row. Resolves with the user's choice.
 */
// learn:start endings
function failed(error: unknown, mark: ReturnType<typeof markWrite>): Promise<"retry" | "discard"> {
	return new Promise((resolve) => {
		let toastId: string | number | undefined;
		const decide = (decision: "retry" | "discard") => {
			if (toastId !== undefined) toast.dismiss(toastId);
			resolve(decision);
		};
		mark.failed(
			() => decide("retry"),
			() => decide("discard"),
		);
		toastId = toast.error(m.crud_write_failed_title(), {
			description: errorMessage(error),
			duration: Number.POSITIVE_INFINITY,
			action: { label: m.crud_write_retry(), onClick: () => decide("retry") },
			cancel: { label: m.crud_write_discard(), onClick: () => decide("discard") },
		});
	});
}

/**
 * The Undo window: a toast with Undo for UNDO_MS. Resolves true when the write should be
 * sent (the window ended, or the page is going away) and false when the user took it back.
 */
function undoWindow(message: string): Promise<boolean> {
	return new Promise((resolve) => {
		let toastId: string | number | undefined;
		const end = (send: boolean) => {
			clearTimeout(timer);
			window.removeEventListener("pagehide", flush);
			if (toastId !== undefined) toast.dismiss(toastId);
			resolve(send);
		};
		const flush = () => end(true);
		// timer: the Undo window, one delay before the write is sent (decision 0304), not pacing.
		const timer = setTimeout(flush, UNDO_MS);
		window.addEventListener("pagehide", flush);
		toastId = undoToast(message, () => end(false));
	});
}
// learn:end endings
