import { crudCollection } from "@/lib/crud/collection";
import { chaalKeys } from "../keys";
import type { LocalGameSummary } from "./schema";

/**
 * The account's local games (the history) as a TanStack DB collection over its query
 * (decision 0336): a delete leaves at once with Undo, comes back if the server refuses, and
 * is tried again after a lost answer. Imported by components below Chaal's `<DbScope>` only (0189).
 */
export const chaalLocalGameRows = crudCollection<LocalGameSummary>("chaal-local-games", chaalKeys.localGames());
