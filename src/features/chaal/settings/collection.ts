import { crudCollection } from "@/lib/crud/collection";
import { chaalKeys } from "../keys";
import { type PreferencesRow, preferenceRowsOf } from "./lib/rows";

/**
 * A session's preferences as a one-row TanStack DB collection over their query (decision
 * 0336, as Taskline's project, 0325): a change shows at once on every board, goes back if
 * the server refuses, and is tried again after a lost answer. Read by Chaal's frame, below
 * its `<DbScope>` (0189).
 */
export const chaalPreferenceRows = crudCollection<PreferencesRow>(
	"chaal-preferences",
	chaalKeys.preferences(),
	preferenceRowsOf,
);
