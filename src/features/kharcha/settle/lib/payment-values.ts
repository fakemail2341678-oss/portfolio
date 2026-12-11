import { z } from "zod";
import { CURRENCIES } from "@/lib/i18n/currency";
import { isoDate, optionalText } from "@/lib/validation";
import { METHOD_MAX, PAYMENT_NOTE_MAX } from "../../schema";

/** The settle dialog's fields: the debt picked (or "custom" with both people), the amount in major units, another currency's rate. */
export const paymentValuesSchema = z.object({
	choice: z.string(),
	fromId: z.string(),
	toId: z.string(),
	amount: z.number().optional(),
	currency: z.enum(CURRENCIES),
	other: z.boolean(),
	paidCurrency: z.enum(CURRENCIES),
	rate: z.string(),
	method: optionalText({ max: METHOD_MAX }),
	note: optionalText({ max: PAYMENT_NOTE_MAX }),
	paidOn: isoDate(),
});

/** What the settle dialog's form holds (and gives back when the save is refused). */
export type PaymentValues = z.infer<typeof paymentValuesSchema>;
