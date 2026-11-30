import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { RecurringView } from "../types";

/**
 * The caller's recurring expenses as a TanStack DB collection (decision 0329), over Settings →
 * Recurring: a skip moves the next day at once (`afterSkip`), a pause or a resume shows, a
 * delete leaves with Undo. Pages below the shell's `<DbScope>` import it, never a route or
 * `queries.ts`.
 */
export const recurringRows = collectionPer((userId: string) =>
	crudCollection<RecurringView>(`kharcha-recurring:${userId}`, kharchaKeys.recurring(userId)),
);
