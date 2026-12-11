import { z } from "zod";
import type { ImageAsset } from "@/features/attachments/schema";
import { CURRENCIES } from "@/lib/i18n/currency";
import { isoDate, optionalText } from "@/lib/validation";
import { MERCHANT_MAX, NOTES_MAX, TITLE_MAX } from "../../schema";

/** The expense dialog's fields: the amount in major units, the pickers' ids or "none"; the split is held beside them. */
export const expenseValuesSchema = z.object({
	kind: z.enum(["expense", "refund"]),
	amount: z.number().optional(),
	currency: z.enum(CURRENCIES),
	spentOn: isoDate(),
	merchant: optionalText({ max: MERCHANT_MAX }),
	title: optionalText({ max: TITLE_MAX }),
	categoryId: z.string(),
	tags: z.array(z.string()),
	methodId: z.string(),
	notes: optionalText({ max: NOTES_MAX }),
	receipts: z.array(z.custom<ImageAsset>()),
});

/** What the expense dialog's form holds (and gives back when the save is refused). */
export type ExpenseValues = z.infer<typeof expenseValuesSchema>;
