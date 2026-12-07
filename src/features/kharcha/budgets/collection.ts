import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { BudgetView } from "../types";

/**
 * The caller's budgets as a TanStack DB collection (decision 0329), over Insights' list: a
 * deleted one leaves at once, with Undo. How each stands is the server's. Pages below the
 * shell's `<DbScope>` import it, never a route or `queries.ts`.
 */
export const budgetRows = collectionPer((userId: string) =>
	crudCollection<BudgetView>(`kharcha-budgets:${userId}`, kharchaKeys.budgets(userId)),
);
