import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { KharchaMe, SpendItem } from "../types";
import { type OrderedSearch, orderedSearch } from "./lib/searches";

/**
 * Spend's rows and the caller's saved searches as TanStack DB collections (decision 0328).
 * `spendRows` holds the rows of every page of Spend read (one per expense or payment): a bulk
 * change, a new or edited expense shows there at once. `searchRows` holds the saved searches
 * of the caller's `me`, each with its place, so a new one, a new name, a new order or a delete
 * shows in the rail and the dialog at once. Pages below the shell's `<DbScope>` import them.
 */
export const spendRows = collectionPer((userId: string) =>
	crudCollection<SpendItem>(`kharcha-spend:${userId}`, kharchaKeys.spends(userId)),
);

/** The caller's saved searches, in their order (`position`). */
export const searchRows = collectionPer((userId: string) =>
	crudCollection<OrderedSearch>(`kharcha-searches:${userId}`, kharchaKeys.me(userId), (cached) =>
		((cached as KharchaMe | undefined)?.searches ?? []).map(orderedSearch),
	),
);
