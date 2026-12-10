import "@tanstack/react-start/server-only";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { threadKey } from "@/features/kharcha/lib/notifications";
import { convertAt } from "@/features/kharcha/money/lib/convert";
import type { CreatePaymentInput, UpdatePaymentInput } from "@/features/kharcha/schema";
import type { PaymentView } from "@/features/kharcha/types";
import { AppError, ruleError } from "@/lib/errors";
import { minorDigits } from "@/lib/i18n/currency";
import type { IsoDate } from "@/lib/i18n/date-only";
import { m } from "@/paraglide/messages";
import { insertById, rowById, saveVersioned } from "@/server/db/crud";
import { type KhPaymentRow, khPayment } from "@/server/db/schema";
import { inTransaction } from "@/server/db/transaction";
import type { Tx } from "@/server/db/types";
import { deliverAfter } from "@/server/notify/deliver-after";
import {
	assertGroupCan,
	assertSourceCan,
	groupPaymentAccess,
	type KharchaServices,
	type Me,
	type PaymentAccess,
	resolveFriend,
	resolveGroup,
	resolveMe,
	resolvePayment,
	trashRepeat,
} from "../access";
import { type ActivityScope, fieldChanges, pairOf, recordActivity } from "../activity";
import { currentMembersAmong } from "../expenses/repository";
import { writeLedger } from "../ledger";
import { produce } from "../notify/produce";
import { befriend, loadPeople } from "../people";
import { bumpRevs } from "../rev";
import { assertCurrencyOffered, assertFormerSettled, touched } from "../rules";
import { assertQuota, getSettings, quotasFor } from "../settings";

/**
 * Kharcha's payments (docs/guides/kharcha.md "Payments"): settling up, recorded. A payment
 * from X to Y writes "Y owes X" to the ledger, which takes it off what X owed Y. Every
 * write is one transaction, as an expense's.
 */

const scopeOf = (payment: Pick<KhPaymentRow, "groupId" | "fromPerson" | "toPerson">): ActivityScope => ({
	groupId: payment.groupId,
	pair: payment.groupId ? null : pairOf([payment.fromPerson, payment.toPerson]),
});

/** What was handed over in another currency, as columns: all three or none. */
const paidColumns = (paid: { currency: string; amountMinor: number; rate: string } | null) => ({
	paidCurrency: paid?.currency ?? null,
	paidAmountMinor: paid?.amountMinor ?? null,
	rate: paid?.rate ?? null,
});

/**
 * What was handed over in another currency must be that currency, and the amount at the typed
 * rate (decision 0285): the browser shows it from the same function, so a mismatch is a
 * stale or forged form.
 */
function assertPaidAtRate(input: Pick<NewPayment, "amountMinor" | "currency" | "paid">): void {
	const { paid } = input;
	if (!paid) return;
	if (paid.currency === input.currency) {
		throw ruleError("BAD_REQUEST", "Kharcha payment: the same currency", m.kharcha_error_paid_same_currency());
	}
	const expected = convertAt(input.amountMinor, minorDigits(input.currency), minorDigits(paid.currency), paid.rate);
	if (expected !== paid.amountMinor) {
		throw ruleError("BAD_REQUEST", "Kharcha payment: paid amount and rate disagree", m.kharcha_error_paid_rate());
	}
}

export type NewPayment = {
	id?: string | undefined;
	groupId: string | null;
	fromId: string;
	toId: string;
	amountMinor: number;
	currency: string;
	paid: { currency: string; amountMinor: number; rate: string } | null;
	method: string;
	note: string;
	paidOn: IsoDate;
};

/** Writes a new payment once access is settled (the services, and the sample data). */
export async function addPayment(tx: Tx, actorId: string, input: NewPayment): Promise<KhPaymentRow> {
	const payment = await insertById(
		tx,
		khPayment,
		{
			...(input.id ? { id: input.id } : {}),
			groupId: input.groupId,
			fromPerson: input.fromId,
			toPerson: input.toId,
			amountMinor: input.amountMinor,
			currency: input.currency,
			...paidColumns(input.paid),
			method: input.method,
			note: input.note,
			paidOn: input.paidOn,
			createdBy: actorId,
		},
		"Payment",
	);
	await writeLedger(tx, { payment });
	// Someone who left while it was being written (writeLedger waited for them) owes nothing by it.
	if (payment.groupId) await assertFormerSettled(tx, payment.groupId);
	await befriend(tx, [[payment.fromPerson, payment.toPerson]]);
	await recordActivity(tx, actorId, scopeOf(payment), { kind: "payment.created", paymentId: payment.id });
	await bumpRevs(tx, await touched(tx, payment.groupId, [actorId, payment.fromPerson, payment.toPerson]));
	return payment;
}

async function paymentView(tx: Tx, me: Me, access: PaymentAccess): Promise<PaymentView> {
	const { payment } = access;
	return {
		id: payment.id,
		groupId: payment.groupId,
		fromId: payment.fromPerson,
		toId: payment.toPerson,
		amountMinor: payment.amountMinor,
		currency: payment.currency,
		paid:
			payment.paidCurrency && payment.paidAmountMinor !== null && payment.rate !== null
				? { currency: payment.paidCurrency, amountMinor: payment.paidAmountMinor, rate: payment.rate }
				: null,
		method: payment.method,
		note: payment.note,
		paidOn: payment.paidOn,
		people: await loadPeople(tx, me.personId, [payment.fromPerson, payment.toPerson, payment.createdBy]),
		createdBy: payment.createdBy,
		version: payment.version,
		deletedAt: payment.deletedAt?.toISOString() ?? null,
		createdAt: payment.createdAt.toISOString(),
		can: access.can,
	};
}

export async function getPayment({ db, user }: KharchaServices, paymentId: string): Promise<PaymentView> {
	return inTransaction(db, async (tx) => {
		const me = await resolveMe(tx, user);
		return paymentView(tx, me, await resolvePayment(tx, me, paymentId));
	});
}

/**
 * A create sent again (decisions 0305, 0328): the browser makes the payment's id, so after a
 * lost answer it sends the same create and finds the payment it recorded, with nothing checked
 * or written twice (the quota, the ledger, the history, the notice). Someone else's id is a
 * CONFLICT. Null: no payment has this id yet.
 */
async function repeatOf(tx: Tx, me: Me, id: string): Promise<PaymentView | null> {
	const row = await rowById(tx, khPayment, id);
	if (row === null) return null;
	if (row.createdBy !== me.personId) throw new AppError("CONFLICT", "Payment: the id is taken");
	return paymentView(tx, me, await resolvePayment(tx, me, id));
}

/**
 * Records a payment. In a group: between two of its current members, by any of them.
 * Outside one: the caller paid a friend, or a friend paid the caller.
 */
// learn:start create
export async function createPayment(
	{ db, user, deliver }: KharchaServices,
	input: CreatePaymentInput,
): Promise<PaymentView> {
	const { view, instant } = await inTransaction(db, async (tx) => {
		const me = await resolveMe(tx, user);
		const repeat = input.id ? await repeatOf(tx, me, input.id) : null;
		if (repeat) return { view: repeat, instant: [] };
		const group = input.groupId ? await resolveGroup(tx, me, input.groupId) : null;
		if (input.fromId === input.toId) {
			throw ruleError("BAD_REQUEST", "Kharcha payment: one person", m.kharcha_error_payment_people());
		}
		if (group) {
			assertGroupCan(group, "edit");
			const members = await currentMembersAmong(tx, group.group.id, [input.fromId, input.toId]);
			if (members.size !== 2) {
				throw ruleError("BAD_REQUEST", "Kharcha: not a member of the group", m.kharcha_error_not_member());
			}
		} else {
			const other = input.fromId === me.personId ? input.toId : input.toId === me.personId ? input.fromId : null;
			if (!other) {
				throw ruleError("BAD_REQUEST", "Kharcha: the caller isn't on the payment", m.kharcha_error_not_involved());
			}
			await resolveFriend(tx, me, other);
		}
		const settings = await getSettings(tx);
		assertCurrencyOffered(settings, input.currency);
		if (input.paid) assertCurrencyOffered(settings, input.paid.currency);
		assertPaidAtRate(input);
		await assertQuota(tx, `${me.personId}:payments`, {
			table: khPayment,
			where: eq(khPayment.createdBy, me.personId),
			max: quotasFor(settings, user).payments,
		});
		const payment = await addPayment(tx, me.personId, input);
		// Task 92: whoever was paid hears (never the one who recorded it).
		const { instant } = await produce(tx, { personId: me.personId, name: me.person.displayName }, [
			{
				kind: "payment.received",
				to: [payment.toPerson],
				thread: payment.groupId ? threadKey("g", payment.groupId) : threadKey("f", payment.fromPerson),
				groupId: payment.groupId,
				data: {
					amounts: [{ currency: payment.currency, amountMinor: payment.amountMinor }],
					...(group ? { group: group.group.name } : {}),
				},
			},
		]);
		const can = { edit: true, delete: true, restore: false };
		const access = group ? groupPaymentAccess(me, payment, group) : { payment, group, held: false, can };
		const view = await paymentView(tx, me, access);
		return { view, instant };
	});
	deliverAfter(deliver, instant);
	return view;
}
// learn:end create

/** The payment form's save, at the `version` it was loaded with. Who paid whom doesn't change: delete it and record another. */
export async function updatePayment({ db, user }: KharchaServices, input: UpdatePaymentInput): Promise<PaymentView> {
	return inTransaction(db, async (tx) => {
		const me = await resolveMe(tx, user);
		const access = await resolvePayment(tx, me, input.paymentId);
		assertSourceCan(access, "edit");
		const before = access.payment;
		if (input.currency !== before.currency || (input.paid && input.paid.currency !== before.paidCurrency)) {
			const settings = await getSettings(tx);
			assertCurrencyOffered(settings, input.currency);
			if (input.paid) assertCurrencyOffered(settings, input.paid.currency);
		}
		assertPaidAtRate(input);
		const payment = await saveVersioned(tx, khPayment, {
			id: before.id,
			version: input.version,
			what: "Payment",
			set: {
				amountMinor: input.amountMinor,
				currency: input.currency,
				...paidColumns(input.paid),
				method: input.method,
				note: input.note,
				paidOn: input.paidOn,
			},
			// Every field of the form is a column of the row: holding them all is the whole edit (a repeat).
			repeat: () => true,
		});
		await writeLedger(tx, { payment });
		if (payment.groupId) await assertFormerSettled(tx, payment.groupId);
		const scalars = (row: KhPaymentRow) => ({
			amountMinor: row.amountMinor,
			currency: row.currency,
			paidOn: row.paidOn,
			method: row.method,
			note: row.note,
			// What was handed over in another currency is part of the edit too.
			paidCurrency: row.paidCurrency,
			paidAmountMinor: row.paidAmountMinor,
			rate: row.rate,
		});
		await recordActivity(
			tx,
			me.personId,
			scopeOf(payment),
			...fieldChanges("payment.updated", scalars(before), scalars(payment)).map((entry) => ({
				...entry,
				paymentId: payment.id,
			})),
		);
		await bumpRevs(tx, await touched(tx, payment.groupId, [me.personId, payment.fromPerson, payment.toPerson]));
		return paymentView(tx, me, { ...access, payment });
	});
}

async function setDeleted(
	{ db, user }: KharchaServices,
	paymentId: string,
	deleted: boolean,
	now = new Date(),
): Promise<PaymentView> {
	return inTransaction(db, async (tx) => {
		const me = await resolveMe(tx, user);
		const access = await resolvePayment(tx, me, paymentId, now);
		if (trashRepeat(access, deleted)) return paymentView(tx, me, access);
		assertSourceCan(access, deleted ? "delete" : "restore");
		const [payment] = await tx
			.update(khPayment)
			.set({ deletedAt: deleted ? now : null })
			.where(and(eq(khPayment.id, paymentId), deleted ? isNull(khPayment.deletedAt) : isNotNull(khPayment.deletedAt)))
			.returning();
		if (!payment) {
			throw deleted
				? ruleError("FORBIDDEN", "Kharcha: in the trash", m.kharcha_error_in_trash())
				: ruleError("FORBIDDEN", "Kharcha: not in the trash", m.kharcha_error_not_in_trash());
		}
		await writeLedger(tx, { payment });
		if (payment.groupId) await assertFormerSettled(tx, payment.groupId);
		await recordActivity(tx, me.personId, scopeOf(payment), {
			kind: deleted ? "payment.deleted" : "payment.restored",
			paymentId: payment.id,
		});
		await bumpRevs(tx, await touched(tx, payment.groupId, [me.personId, payment.fromPerson, payment.toPerson]));
		const editable = access.can.delete || access.can.restore;
		return paymentView(tx, me, {
			...access,
			payment,
			can: { edit: editable && !deleted, delete: editable && !deleted, restore: editable && deleted },
		});
	});
}

export const deletePayment = (services: KharchaServices, paymentId: string, now?: Date) =>
	setDeleted(services, paymentId, true, now);

export const restorePayment = (services: KharchaServices, paymentId: string, now?: Date) =>
	setDeleted(services, paymentId, false, now);
