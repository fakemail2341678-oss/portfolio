import { createServerFn } from "@tanstack/react-start";
import {
	budgetIdInputSchema,
	budgetMonthInputSchema,
	createBudgetInputSchema,
	updateBudgetInputSchema,
} from "@/features/kharcha/schema";
import type { BudgetView } from "@/features/kharcha/types";
import { zodInput } from "@/functions/_lib/validator";
import { requireKharchaUser, withKharchaServices } from "@/middleware/kharcha";
import {
	createBudget,
	deleteBudget,
	listBudgets,
	setBudgetMonth,
	updateBudget,
} from "@/server/kharcha/budgets/service";

/**
 * Budgets (Task 94): the caller's own, each change answering with all of them. Anyone
 * signed in, guests included (`requireKharchaUser`); another's budget is NOT_FOUND (the
 * access matrix: tests/server/kharcha-access.test.ts).
 */

// list: bounded, the caller's budgets (the budgets quota, 30), the page that edits them.
export const listKharchaBudgets = createServerFn({ method: "GET" })
	.middleware([requireKharchaUser, withKharchaServices])
	.handler(({ context }): Promise<BudgetView[]> => listBudgets(context));

export const createKharchaBudget = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(createBudgetInputSchema))
	.handler(({ data, context }): Promise<BudgetView[]> => createBudget(context, data));

export const updateKharchaBudget = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(updateBudgetInputSchema))
	.handler(({ data, context }): Promise<BudgetView[]> => updateBudget(context, data));

/** A monthly budget's own amount for one month (null: the budget's amount again). */
export const setKharchaBudgetMonth = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(budgetMonthInputSchema))
	.handler(({ data, context }): Promise<BudgetView[]> => setBudgetMonth(context, data));

export const deleteKharchaBudget = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(budgetIdInputSchema))
	.handler(({ data, context }): Promise<BudgetView[]> => deleteBudget(context, data.budgetId));
