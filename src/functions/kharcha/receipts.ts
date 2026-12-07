import { createServerFn } from "@tanstack/react-start";
import type { ImageAsset, UploadTicket } from "@/features/attachments/schema";
import { createDraftInputSchema, receiptIdInputSchema, receiptUploadInputSchema } from "@/features/kharcha/schema";
import type { ReceiptDraftView, ReceiptReading } from "@/features/kharcha/types";
import { zodInput } from "@/functions/_lib/validator";
import { requireKharchaUser, withKharchaServices } from "@/middleware/kharcha";
import { aiConfigured } from "@/server/ai/client";
import * as reader from "@/server/kharcha/reader/service";
import * as receipts from "@/server/kharcha/receipts/service";

/**
 * Receipts (docs/guides/kharcha.md "Receipts", Task 89): uploads through Kharcha's own
 * functions (its users, guests included, hold no `attachments:upload`), and receipt drafts.
 */

/**
 * Whether uploads are configured (the dialog shows a note instead of the picker when not), and
 * whether a receipt can be read by the AI (a Gemini key is set, decision 0378).
 */
export const getKharchaUploadSettings = createServerFn({ method: "GET" })
	.middleware([requireKharchaUser, withKharchaServices])
	.handler(({ context }): { enabled: boolean; reading: boolean } => ({
		enabled: context.imageStore !== null,
		reading: context.imageStore !== null && aiConfigured(),
	}));

export const signKharchaUpload = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.handler(({ context }): Promise<UploadTicket> => receipts.signReceiptUpload(context));

export const confirmKharchaUpload = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(receiptUploadInputSchema))
	.handler(({ data, context }): Promise<ImageAsset> => receipts.confirmReceiptUpload(context, data.publicId));

/** Removes the caller's own upload that no expense or draft took. */
export const discardKharchaUpload = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(receiptIdInputSchema))
	.handler(({ data, context }): Promise<void> => receipts.discardReceiptUpload(context, data.id));

/** "Add a receipt": uploaded now, its details later (Home lists it). */
export const createKharchaDraft = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(createDraftInputSchema))
	.handler(({ data, context }): Promise<ReceiptDraftView> => receipts.createDraft(context, data.receiptIds, data.id));

export const deleteKharchaDraft = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(receiptIdInputSchema))
	.handler(({ data, context }): Promise<void> => receipts.deleteDraft(context, data.id));

/** "Read the receipt" (decision 0378): the AI reads one receipt the caller can see into the dialog's fields, on their click. */
export const getKharchaReceiptReading = createServerFn({ method: "POST" })
	.middleware([requireKharchaUser, withKharchaServices])
	.validator(zodInput(receiptIdInputSchema))
	.handler(({ data, context }): Promise<ReceiptReading> => reader.readReceipt(context, data.id));
