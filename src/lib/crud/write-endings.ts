import { isAppError } from "@/lib/errors";

/*
 * How a write ends quietly: the user took it back, or it was built on one that did not land. Its own
 * module, so the query client (in every page's entry chunk) can tell them from a bug without loading
 * the write engine (decision 0306).
 */

/** A write the user took back (Undo, or Discard after its last try): nothing more is said about it. */
export class WriteDiscarded extends Error {
	override readonly name = "WriteDiscarded";
	constructor(cause?: unknown) {
		super("The write was discarded", { cause });
	}
}

/** A write dropped because an earlier write on the same rows was refused or discarded (its change was built on that one). */
export class WriteDropped extends Error {
	override readonly name = "WriteDropped";
	constructor() {
		super("An earlier write on the same rows did not land");
	}
}

/** True for the two endings the user caused or was already told about: no toast, no field errors. */
export const isQuietEnding = (error: unknown) => error instanceof WriteDiscarded || error instanceof WriteDropped;

/**
 * A delete's answer when its row is already gone (decision 0321): `deleteThing(…).catch(deletedAlready)`.
 * A delete tried again after a lost answer finds nothing to delete, and NOT_FOUND then means
 * it did its job, so the row must not come back. Any other failure is thrown on.
 *
 * @public
 */
export function deletedAlready(error: unknown): void {
	if (!(isAppError(error) && error.code === "NOT_FOUND")) throw error;
}

/**
 * A dialog's save the server refused (decisions 0321, 0324): the dialog closed when the change
 * showed, and opens again with what was typed and the error, which `CrudFormReturned` puts on
 * its fields.
 *
 * @public
 */
export type RefusedSave<T> = { values: T; error: unknown };
