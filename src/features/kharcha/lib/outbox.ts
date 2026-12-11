import { createKharchaExpense } from "@/functions/kharcha/expenses";
import { createKharchaPayment } from "@/functions/kharcha/payments";
import { keepCreate, type OutboxSenders } from "@/lib/crud/outbox";
import type { CreateExpenseInput, CreatePaymentInput } from "../schema";

/**
 * Kharcha's creates kept on this device until the server has them (decision 0474): an expense
 * and a payment, the two a person records where the network drops. Both send the browser's id,
 * and `createExpense` and `createPayment` find a repeat before their checks.
 */
export const KHARCHA_KEPT = { expense: "kharcha.expense", payment: "kharcha.payment" } as const;

/** useCrudMutation's `outbox` for Kharcha's create of `kind` by `userId` (the signed-in user's id). */
export const keepKharcha = (kind: keyof typeof KHARCHA_KEPT, userId: string) => keepCreate(KHARCHA_KEPT[kind], userId);

/** Each kept create's server function, for `useOutbox` (the server validates the kept input again). */
export const kharchaKeptSenders: OutboxSenders = {
	[KHARCHA_KEPT.expense]: (variables) => createKharchaExpense({ data: variables as CreateExpenseInput }),
	[KHARCHA_KEPT.payment]: (variables) => createKharchaPayment({ data: variables as CreatePaymentInput }),
};
