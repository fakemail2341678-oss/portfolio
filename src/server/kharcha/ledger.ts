import "@tanstack/react-start/server-only";
import { and, eq, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";
import { type Debt, expenseDebts, paymentDebt } from "@/features/kharcha/money/lib/ledger";
import type { Amount } from "@/features/kharcha/types";
import {
	type KhExpenseRow,
	type KhPaymentRow,
	khExpensePayer,
	khExpenseShare,
	khGroup,
	khLedger,
} from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

/**
 * Kharcha's ledger on the server (docs/guides/kharcha.md "The ledger", decision 0278).
 * `writeLedger` is the only writer of `kh_ledger`: every write path of an expense or a
 * payment calls it in its own transaction, so the rows always are what the money core
 * (src/features/kharcha/money/lib/ledger.ts) says the source's debts are. Balances are sums
 * over the rows, per currency, never converted.
 */

type Source =
	| { expense: Pick<KhExpenseRow, "id" | "groupId" | "kind" | "currency" | "deletedAt"> }
	| {
			payment: Pick<
				KhPaymentRow,
				"id" | "groupId" | "fromPerson" | "toPerson" | "amountMinor" | "currency" | "deletedAt"
			>;
	  };

// learn:start write
/**
 * Rewrites the source's rows from what is stored now: an expense's payers and shares, a
 * payment's two people. A source in the trash has none. Returns the debts written.
 */
export async function writeLedger(tx: Tx, source: Source): Promise<Debt[]> {
	// A member leaving locks the group's row: a change of its money waits for them, or they for it, so
	// nobody leaves owing what a change was writing meanwhile (groups/service.ts, `assertSettledIn`).
	const groupId = "expense" in source ? source.expense.groupId : source.payment.groupId;
	if (groupId) await tx.select({ id: khGroup.id }).from(khGroup).where(eq(khGroup.id, groupId)).for("key share");
	if ("expense" in source) {
		const { expense } = source;
		await tx.delete(khLedger).where(eq(khLedger.expenseId, expense.id));
		if (expense.deletedAt) return [];
		const payers = await tx
			.select({ person: khExpensePayer.personId, amount: khExpensePayer.amountMinor })
			.from(khExpensePayer)
			.where(eq(khExpensePayer.expenseId, expense.id))
			.orderBy(khExpensePayer.position);
		const shares = await tx
			.select({ person: khExpenseShare.personId, owed: khExpenseShare.owedMinor })
			.from(khExpenseShare)
			.where(eq(khExpenseShare.expenseId, expense.id))
			.orderBy(khExpenseShare.position);
		const debts = expenseDebts(expense.kind, payers, shares);
		await insertDebts(tx, debts, { expenseId: expense.id, groupId: expense.groupId, currency: expense.currency });
		return debts;
	}
	const { payment } = source;
	await tx.delete(khLedger).where(eq(khLedger.paymentId, payment.id));
	if (payment.deletedAt) return [];
	const debts = [paymentDebt(payment.fromPerson, payment.toPerson, payment.amountMinor)];
	await insertDebts(tx, debts, { paymentId: payment.id, groupId: payment.groupId, currency: payment.currency });
	return debts;
}

async function insertDebts(
	tx: Tx,
	debts: ReadonlyArray<Debt>,
	source: { expenseId?: string; paymentId?: string; groupId: string | null; currency: string },
): Promise<void> {
	if (debts.length === 0) return;
	await tx.insert(khLedger).values(
		debts.map((debt) => ({
			...source,
			debtorId: debt.debtor,
			creditorId: debt.creditor,
			amountMinor: debt.amount,
		})),
	);
}
// learn:end write

const total = sql<number>`sum(${khLedger.amountMinor})`.mapWith(Number);

/**
 * `personId`'s side of the rows it is on, summed in one query (Task 23): what it is owed
 * counts up, what it owes counts down. Its rows are found through both person indexes.
 */
const signedFor = (personId: string) =>
	sql<number>`sum(case when ${khLedger.creditorId} = ${personId} then ${khLedger.amountMinor} else -${khLedger.amountMinor} end)`.mapWith(
		Number,
	);

/** The rows `personId` is on, either side; `otherId` narrows them to the debts between the two. */
const onRows = (personId: string, otherId?: string) =>
	or(
		and(eq(khLedger.creditorId, personId), otherId ? eq(khLedger.debtorId, otherId) : undefined),
		and(eq(khLedger.debtorId, personId), otherId ? eq(khLedger.creditorId, otherId) : undefined),
	);

/** Which rows a balance is summed over: one group's, those outside any group, or all. */
export type LedgerScope = { groupId?: string | null };

const inScope = (scope: LedgerScope): SQL | undefined =>
	scope.groupId === undefined
		? undefined
		: scope.groupId === null
			? isNull(khLedger.groupId)
			: eq(khLedger.groupId, scope.groupId);

export type PairBalance = { personId: string; currency: string; amountMinor: number };

/**
 * What each other person owes `meId` per currency (below zero: what `meId` owes them),
 * from the debts between them; pairs at zero are left out. `otherId` narrows it to one person.
 */
export async function pairBalances(
	db: Db | Tx,
	meId: string,
	scope: LedgerScope & { otherId?: string } = {},
): Promise<PairBalance[]> {
	const other = sql<string>`case when ${khLedger.creditorId} = ${meId} then ${khLedger.debtorId} else ${khLedger.creditorId} end`;
	const rows = await db
		.select({ personId: other, currency: khLedger.currency, amountMinor: signedFor(meId) })
		.from(khLedger)
		.where(and(onRows(meId, scope.otherId), inScope(scope)))
		.groupBy(sql`1`, khLedger.currency);
	return rows.filter((entry) => entry.amountMinor !== 0);
}

export type GroupNet = { personId: string; currency: string; netMinor: number };

/**
 * Every person's net in a group per currency: what they are owed minus what they owe.
 * The nets of one currency sum to zero; people at zero are left out.
 */
export async function groupNets(db: Db | Tx, groupId: string): Promise<GroupNet[]> {
	return netsOfDebts(await groupDebts(db, groupId));
}

/** A group's debts per pair and currency, each way as written: one query that both its nets and its pairs are worked out from. */
async function groupDebts(db: Db | Tx, groupId: string) {
	return db
		.select({ debtor: khLedger.debtorId, creditor: khLedger.creditorId, currency: khLedger.currency, amount: total })
		.from(khLedger)
		.where(eq(khLedger.groupId, groupId))
		.groupBy(khLedger.debtorId, khLedger.creditorId, khLedger.currency);
}

type GroupDebt = Awaited<ReturnType<typeof groupDebts>>[number];

/** Each person's net per currency from a group's debts: a creditor up, a debtor down; people at zero left out. */
function netsOfDebts(rows: ReadonlyArray<GroupDebt>): GroupNet[] {
	const sums = new Map<string, GroupNet>();
	const add = (personId: string, currency: string, amount: number) => {
		const key = `${personId}|${currency}`;
		const entry = sums.get(key) ?? { personId, currency, netMinor: 0 };
		entry.netMinor += amount;
		sums.set(key, entry);
	};
	for (const row of rows) {
		add(row.creditor, row.currency, row.amount);
		add(row.debtor, row.currency, -row.amount);
	}
	return [...sums.values()].filter((entry) => entry.netMinor !== 0);
}

export type PairDebt = { from: string; to: string; currency: string; amount: number };

/**
 * Who owes whom in a group, pair by pair, per currency (a group with simplify off, Task 91):
 * the debts each way between two people netted to one. Pairs at zero are left out.
 */
export async function groupPairs(db: Db | Tx, groupId: string): Promise<PairDebt[]> {
	const rows = await groupDebts(db, groupId);
	// Above zero: `lo` owes `hi`.
	const sums = new Map<string, { lo: string; hi: string; currency: string; amount: number }>();
	for (const row of rows) {
		const [lo, hi] = row.debtor < row.creditor ? [row.debtor, row.creditor] : [row.creditor, row.debtor];
		const key = `${lo}|${hi}|${row.currency}`;
		const entry = sums.get(key) ?? { lo, hi, currency: row.currency, amount: 0 };
		entry.amount += row.debtor === lo ? row.amount : -row.amount;
		sums.set(key, entry);
	}
	return [...sums.values()]
		.filter((entry) => entry.amount !== 0)
		.map((entry) =>
			entry.amount > 0
				? { from: entry.lo, to: entry.hi, currency: entry.currency, amount: entry.amount }
				: { from: entry.hi, to: entry.lo, currency: entry.currency, amount: -entry.amount },
		);
}

/** One person's net in a group per currency; empty when they are settled there. */
export async function groupNetOf(db: Db | Tx, groupId: string, personId: string): Promise<Amount[]> {
	const rows = await db
		.select({ currency: khLedger.currency, amountMinor: signedFor(personId) })
		.from(khLedger)
		.where(and(eq(khLedger.groupId, groupId), onRows(personId)))
		.groupBy(khLedger.currency);
	return rows.filter((row) => row.amountMinor !== 0).sort(byCurrency);
}

/**
 * The caller's net in each of their groups per currency, keyed by group. One query,
 * whatever the number of groups.
 */
export async function netsByGroup(db: Db | Tx, personId: string): Promise<Map<string, Amount[]>> {
	const rows = await db
		.select({ groupId: khLedger.groupId, currency: khLedger.currency, amountMinor: signedFor(personId) })
		.from(khLedger)
		.where(and(onRows(personId), isNotNull(khLedger.groupId)))
		.groupBy(khLedger.groupId, khLedger.currency);
	const nets = new Map<string, Amount[]>();
	for (const { groupId, currency, amountMinor } of rows) {
		if (!groupId) continue;
		const amounts = nets.get(groupId) ?? [];
		if (amountMinor !== 0) amounts.push({ currency, amountMinor });
		nets.set(groupId, amounts);
	}
	for (const amounts of nets.values()) amounts.sort(byCurrency);
	return nets;
}

export const byCurrency = (a: { currency: string }, b: { currency: string }) => a.currency.localeCompare(b.currency);
