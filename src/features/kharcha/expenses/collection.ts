import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { ExpenseDetail } from "../types";

/**
 * Every expense page and panel the caller has read, one row each (decision 0328): moving it
 * to the trash or back, a dismissed duplicate, a comment on it shows there at once, through
 * the write engine. Pages below the shell's `<DbScope>` import it, never a route or `queries.ts`.
 */
export const expenseDetailRows = collectionPer((userId: string) =>
	crudCollection<ExpenseDetail>(`kharcha-expenses:${userId}`, kharchaKeys.expenses(userId), (cached) =>
		cached ? [cached as ExpenseDetail] : [],
	),
);
