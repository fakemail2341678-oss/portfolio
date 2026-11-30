import { toast } from "sonner";
import { m } from "@/paraglide/messages";

/** How long a change can be taken back: the Undo toast's life, and how long a held delete waits. */
export const UNDO_MS = 5000;

/**
 * The kit's one Undo toast (decision 0310): the message, an "Undo" button, UNDO_MS long.
 * Every undoable change says it this way: a held delete (useCrudMutation's `undo`), a change
 * the server has made that a second write takes back, a change kept on the page.
 * Returns the toast's id, to dismiss it early.
 *
 *   undoToast(m.<feature>_<part>_deleted(), () => restore.mutate({ id }));
 */
export function undoToast(message: string, onUndo: () => void, duration = UNDO_MS) {
	return toast(message, { duration, action: { label: m.crud_undo(), onClick: onUndo } });
}
