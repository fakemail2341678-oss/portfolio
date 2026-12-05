import "@tanstack/react-start/server-only";
import { chat } from "@tanstack/ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { MERCHANT_MAX, TITLE_MAX } from "@/features/kharcha/schema";
import type { ReceiptReading } from "@/features/kharcha/types";
import { ruleError } from "@/lib/errors";
import { CURRENCIES, type CurrencyCode, toMajor, toMinor } from "@/lib/i18n/currency";
import { isIsoDate } from "@/lib/i18n/date-only";
import { m } from "@/paraglide/messages";
import type { AiModel } from "@/server/ai/client";
import { runAi, startAiCall } from "@/server/ai/service";
import type { ImageStore } from "@/server/attachments/cloudinary";
import { notFound, rowById } from "@/server/db/crud";
import { attachment, khReceiptDraft } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { createOutbound } from "@/server/http/outbound";
import { type KharchaServices, type Me, resolveExpense, resolveMe } from "../access";
import { DRAFT_RECEIPTS, EXPENSE_RECEIPTS } from "../receipts/service";

/**
 * "Read the receipt" (decision 0378, over 0283's helpers without AI): one receipt the caller
 * can see, sent to the model as a picture on their click, read into what the expense
 * dialog fills: the merchant, a title, the total, its currency and the date. Nothing is
 * saved: the person checks the fields and saves the expense as always.
 */
export type ReaderServices = KharchaServices & {
	ai?: AiModel | null;
	/** The fetch the picture is read from Cloudinary with: tests pass their own. */
	fetcher?: typeof fetch;
};

/** Readings per person an hour; a guest trying the app gets fewer. */
const PER_HOUR = { user: 20, guest: 5 } as const;

/** The picture the model reads: at most 1600 px, a JPEG, a PDF's first page. */
const pictureOf = (store: ImageStore, row: { publicId: string; version: number; format: string }) =>
	store.url(
		row,
		`c_limit,w_1600,h_1600,${["pdf", "gif", "tif", "tiff"].includes(row.format) ? "pg_1," : ""}f_jpg,q_80`,
	);

/** The receipt, if the caller may see it: their own upload no expense took yet, on one of their drafts, or on an expense of theirs. */
async function visibleReceipt(db: Db, me: Me, id: string) {
	const row = await rowById(db, attachment, id);
	if (!row || row.deletedAt) throw notFound("Receipt");
	if (row.entityType === null) {
		if (row.ownerId !== me.id) throw notFound("Receipt");
	} else if (row.entityType === DRAFT_RECEIPTS && row.entityId) {
		const [draft] = await db.select().from(khReceiptDraft).where(eq(khReceiptDraft.id, row.entityId));
		if (draft?.ownerId !== me.personId) throw notFound("Receipt");
	} else if (row.entityType === EXPENSE_RECEIPTS && row.entityId) {
		await resolveExpense(db, me, row.entityId);
	} else {
		throw notFound("Receipt");
	}
	return row;
}

/** What the model answers, each field null where the picture doesn't say. */
const answerSchema = z.object({
	isReceipt: z
		.boolean()
		.meta({ description: "False when the picture is not a receipt, bill or invoice, or can't be read." }),
	merchant: z
		.string()
		.nullable()
		.meta({ description: "The shop's or business's name as printed, without its address." }),
	title: z
		.string()
		.nullable()
		.meta({ description: "What was bought, in two to six words, in the language printed on the receipt." }),
	total: z
		.number()
		.nullable()
		.meta({ description: "The grand total paid, taxes and service included, in the currency's main unit (1250.50)." }),
	currency: z
		.string()
		.nullable()
		.meta({ description: "The currency of the total as an ISO 4217 code (NPR, INR, USD)." }),
	date: z.string().nullable().meta({ description: "The date of the purchase as YYYY-MM-DD." }),
});

const PROMPT = [
	"Read this receipt for an expense tracker.",
	"Give only what is printed on it; leave a field null when it is missing or unreadable, never guess.",
	"Amounts printed in Devanagari digits are ordinary numbers. A receipt from Nepal without a currency sign is in NPR.",
	"A date in the Nepali calendar (Bikram Sambat, e.g. 2081-08-20) must be converted to the Gregorian date.",
].join(" ");

const clip = (value: string | null, max: number) => {
	const text = value?.replace(/\s+/g, " ").trim() ?? "";
	return text ? text.slice(0, max) : null;
};

const isCurrency = (code: string): code is CurrencyCode => (CURRENCIES as readonly string[]).includes(code);

/** The model's answer, held to what the dialog takes: a known currency, a positive amount in its digits, a date not ahead of tomorrow. */
export function readingOf(answer: z.output<typeof answerSchema>, today: string): ReceiptReading {
	if (!answer.isReceipt) return { merchant: null, title: null, amount: null, currency: null, spentOn: null };
	const code = answer.currency?.trim().toUpperCase() ?? "";
	const currency = isCurrency(code) ? code : null;
	const total = answer.total !== null && Number.isFinite(answer.total) && answer.total > 0 ? answer.total : null;
	const tomorrow = new Date(`${today}T00:00:00Z`);
	tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
	const date = answer.date?.trim() ?? "";
	return {
		merchant: clip(answer.merchant, MERCHANT_MAX),
		title: clip(answer.title, TITLE_MAX),
		amount: total === null ? null : toMajor(toMinor(total, currency ?? "NPR"), currency ?? "NPR"),
		currency,
		spentOn: isIsoDate(date) && date >= "2000-01-01" && date <= tomorrow.toISOString().slice(0, 10) ? date : null,
	};
}

/** Reads one receipt the caller can see into the dialog's fields. NOT_FOUND without uploads or AI. */
export async function readReceipt(
	services: ReaderServices,
	receiptId: string,
	now = new Date(),
): Promise<ReceiptReading> {
	const { db, user, imageStore, ai, fetcher } = services;
	if (!imageStore) throw ruleError("NOT_FOUND", "Uploads are not configured", m.error_ai_unavailable());
	const me = await resolveMe(db, user);
	const row = await visibleReceipt(db, me, receiptId);
	const model = await startAiCall(db, ai, {
		feature: "kharcha-receipt",
		caller: user.id,
		rule: { max: user.isGuest ? PER_HOUR.guest : PER_HOUR.user, windowSeconds: 60 * 60 },
	});
	const delivery = createOutbound({
		service: "cloudinary",
		bases: [imageStore.config.deliveryBase],
		timeoutMs: 10_000,
		maxBytes: 8 * 1024 * 1024,
		...(fetcher ? { fetcher } : {}),
	});
	const today = now.toISOString().slice(0, 10);
	return runAi("kharcha-receipt", async () => {
		const response = await delivery(pictureOf(imageStore, row), { outbound: { label: "receipt picture" } });
		if (!response.ok) throw notFound("Receipt");
		const picture = Buffer.from(await response.arrayBuffer()).toString("base64");
		const answer = await chat({
			adapter: model,
			threadId: row.id,
			messages: [
				{
					role: "user",
					content: [
						{ type: "image", source: { type: "data", value: picture, mimeType: "image/jpeg" } },
						{ type: "text", content: `${PROMPT} Today is ${today}.` },
					],
				},
			],
			outputSchema: answerSchema,
		});
		return readingOf(answer, today);
	});
}
