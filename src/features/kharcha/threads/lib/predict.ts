import { REACTIONS, type Reaction } from "../../lib/notifications";
import { expenseDebts, type LedgerEntry, netBalances, paymentDebt } from "../../money/lib/ledger";
import { simplify, type Transfer } from "../../money/lib/simplify";
import type { Paid, Share } from "../../money/lib/split";
import type {
	Amount,
	CategoryChip,
	CommentView,
	ExpenseKind,
	FriendView,
	GroupView,
	KharchaPerson,
	MentionHandle,
	SpendRow,
	ThreadItem,
	ThreadPayment,
} from "../../types";

/**
 * What the browser predicts while an expense, a payment or a comment is on its way to the
 * server (PLAN 15.6, decisions 0305 and 0328): its line in its thread, and the balances of the
 * group or the friend with it. Both come from
 * the money core the server uses (`expenseDebts`, `netBalances`, `simplify`), in integer minor
 * units, so a prediction is what the server will write; the refetch replaces it either way.
 * No React here: the unit tests hold each prediction to the server's arithmetic.
 */

/** An expense as the dialog sends it, with who paid and what each owes (the split already computed). */
export type SentExpense = {
	id: string;
	groupId: string | null;
	kind: ExpenseKind;
	title: string;
	merchant: string;
	amountMinor: number;
	currency: string;
	spentOn: SpendRow["spentOn"];
	payers: ReadonlyArray<Paid>;
	shares: ReadonlyArray<Share>;
};

/**
 * The expense's thread line as the server will send it, from what the dialog sent. What only
 * the server decides stays out: the fixes it will ask for (none shown until the refetch).
 */
export function predictedLine(
	sent: SentExpense,
	{
		me,
		people,
		category,
		receipts,
		at,
	}: {
		/** The caller's person id. */
		me: string;
		/** Everyone the expense can name (the dialog's people). */
		people: ReadonlyMap<string, KharchaPerson>;
		category: CategoryChip | null;
		receipts: number;
		/** When it was made: an edit keeps its line's, a create is now. */
		at: string;
	},
): Extract<ThreadItem, { type: "expense" }> {
	const named = [
		...new Set([...sent.payers.map((payer) => payer.person), ...sent.shares.map((share) => share.person)]),
	];
	const expense: SpendRow = {
		id: sent.id,
		groupId: sent.groupId,
		kind: sent.kind,
		title: sent.title || sent.merchant,
		merchant: sent.merchant,
		amountMinor: sent.amountMinor,
		currency: sent.currency,
		spentOn: sent.spentOn,
		payers: sent.payers.map((payer) => ({ personId: payer.person, amountMinor: payer.amount })),
		shares: sent.shares.map((share) => ({ personId: share.person, owedMinor: share.owed })),
		people: named.flatMap((id) => {
			const person = people.get(id);
			return person ? [person] : [];
		}),
		myShareMinor: sent.shares.find((share) => share.person === me)?.owed ?? 0,
		myPaidMinor: sent.payers.find((payer) => payer.person === me)?.amount ?? 0,
		category,
		fixes: [],
		receipts,
	};
	return { type: "expense", id: sent.id, day: sent.spentOn, at, expense };
}

/**
 * A thread's lines as the page shows them: the server's, in its order (oldest first), each as
 * the collection has it now, then the lines being created, newest last (where a new line goes
 * in a thread, until the refetch places it by its day).
 */
export function inThreadOrder(live: ReadonlyArray<ThreadItem>, server: ReadonlyArray<ThreadItem>): ThreadItem[] {
	const onServer = new Set(server.map((item) => item.id));
	const created = live.filter((item) => !onServer.has(item.id)).reverse();
	return [...live.filter((item) => onServer.has(item.id)), ...created];
}

/** The ledger rows an expense line makes, with its currency (the server's `writeLedger`, as arithmetic). */
export function lineDebts(row: Pick<SpendRow, "kind" | "payers" | "shares" | "currency">): LedgerEntry[] {
	return expenseDebts(
		row.kind,
		row.payers.map((payer) => ({ person: payer.personId, amount: payer.amountMinor })),
		row.shares.map((share) => ({ person: share.personId, owed: share.owedMinor })),
	).map((debt) => ({ ...debt, currency: row.currency }));
}

/** A payment as the settle dialog sends it: who paid whom, how much, and its own fields. */
export type SentPayment = Omit<ThreadPayment, "people">;

/**
 * The payment's thread line as the server will send it (decision 0328): `people` are the two
 * it names, from the dialog's; `at` is now for a create, the line's own for an edit.
 */
export function predictedPayment(
	sent: SentPayment,
	{ people, at }: { people: ReadonlyArray<KharchaPerson>; at: string },
): Extract<ThreadItem, { type: "payment" }> {
	// The payer, then the payee, as the server names them.
	const named = [sent.fromId, sent.toId].flatMap((id) => people.filter((person) => person.id === id).slice(0, 1));
	return { type: "payment", id: sent.id, day: sent.paidOn, at, payment: { ...sent, people: named } };
}

/** The ledger row a payment line makes (the server's `writeLedger`, as arithmetic). */
const paymentDebts = (payment: Pick<ThreadPayment, "fromId" | "toId" | "amountMinor" | "currency">): LedgerEntry[] => [
	{ ...paymentDebt(payment.fromId, payment.toId, payment.amountMinor), currency: payment.currency },
];

/** Every debt the expense and payment lines of a thread make. */
const threadDebts = (items: ReadonlyArray<ThreadItem>): LedgerEntry[] =>
	items.flatMap((item) =>
		item.type === "expense" ? lineDebts(item.expense) : item.type === "payment" ? paymentDebts(item.payment) : [],
	);

/**
 * The group as it will be once the caller's changes land: `server` is the thread as the server
 * sent it, `live` the same lines with the changes still on their way (a new expense, an edited
 * one). The difference between their debts moves every member's net, the caller's balance, and
 * the suggested payments (the fewest, or pair by pair, as the group's setting says), in the
 * members' order as the server sorts them. Without a difference the group is returned as it is.
 */
export function predictGroup(
	group: GroupView,
	server: ReadonlyArray<ThreadItem>,
	live: ReadonlyArray<ThreadItem>,
	me: string,
): GroupView {
	const removed = threadDebts(server).map((debt) => ({ ...debt, amount: -debt.amount }));
	const delta = netBalances([...threadDebts(live), ...removed]);
	const moved = [...delta].filter(([, nets]) => [...nets.values()].some((value) => value !== 0));
	if (moved.length === 0) return group;

	const rank = new Map(group.members.map((member, index) => [member.person.id, index]));
	const byRank = (a: string, b: string) =>
		(rank.get(a) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b) ?? Number.MAX_SAFE_INTEGER);
	const currencies = [...new Set([...group.nets.map((net) => net.currency), ...delta.keys()])].sort();
	const nets = currencies.flatMap((currency): GroupView["nets"] => {
		const before = group.nets.find((net) => net.currency === currency);
		const change = delta.get(currency) ?? new Map<string, number>();
		const totals = new Map((before?.people ?? []).map((person) => [person.personId, person.netMinor]));
		for (const [person, amount] of change) totals.set(person, (totals.get(person) ?? 0) + amount);
		const people = [...totals]
			.filter(([, netMinor]) => netMinor !== 0)
			.sort(([a], [b]) => byRank(a, b))
			.map(([personId, netMinor]) => ({ personId, netMinor }));
		if (people.length === 0) return [];
		const suggested = group.settings.simplify
			? simplify(people.map((person) => ({ person: person.personId, net: person.netMinor })))
			: pairwise(before?.suggested ?? [], [...threadDebts(live), ...removed], currency, byRank);
		return [{ currency, people, suggested }];
	});
	const balances: Amount[] = nets.flatMap((net) => {
		const mine = net.people.find((person) => person.personId === me);
		return mine ? [{ currency: net.currency, amountMinor: mine.netMinor }] : [];
	});
	return { ...group, nets, balances };
}

/**
 * The friend as they will be once the caller's changes in their thread land (decision 0328):
 * `server` is the thread's lines as the server sent them, `live` the same with the changes on
 * their way. The debts between the two that the difference makes move the friend's balance
 * (above zero they owe the caller), per currency; a currency at zero leaves the list. Their
 * groups' balances are in their own threads, which these lines don't touch.
 */
export function predictFriend(
	friend: FriendView,
	server: ReadonlyArray<ThreadItem>,
	live: ReadonlyArray<ThreadItem>,
	me: string,
): FriendView {
	const them = friend.person.id;
	const between = (items: ReadonlyArray<ThreadItem>, sign: 1 | -1) =>
		threadDebts(items).flatMap((debt): Amount[] => {
			if (debt.debtor === them && debt.creditor === me)
				return [{ currency: debt.currency, amountMinor: sign * debt.amount }];
			if (debt.debtor === me && debt.creditor === them)
				return [{ currency: debt.currency, amountMinor: -sign * debt.amount }];
			return [];
		});
	const delta = new Map<string, number>();
	for (const { currency, amountMinor } of [...between(live, 1), ...between(server, -1)]) {
		delta.set(currency, (delta.get(currency) ?? 0) + amountMinor);
	}
	if ([...delta.values()].every((amount) => amount === 0)) return friend;
	const totals = new Map(friend.balances.map((balance) => [balance.currency, balance.amountMinor]));
	for (const [currency, amount] of [...delta].sort(([a], [b]) => a.localeCompare(b))) {
		totals.set(currency, (totals.get(currency) ?? 0) + amount);
	}
	const balances = [...totals]
		.filter(([, amountMinor]) => amountMinor !== 0)
		.map(([currency, amountMinor]) => ({ currency, amountMinor }));
	return { ...friend, balances };
}

/** A comment as the composer sends it, and who wrote it (the caller). */
export type SentComment = { id: string; body: string; mentions: ReadonlyArray<MentionHandle>; author: KharchaPerson };

/**
 * The comment as the server will send it back to its author (decision 0328): theirs to edit
 * and delete, no reactions yet. Its text is drawn by `commentParts` on the page, as every
 * comment's is, so the line is the server's.
 */
export function predictedComment(sent: SentComment, at: string): CommentView {
	return {
		id: sent.id,
		author: sent.author,
		body: sent.body,
		mentions: [...sent.mentions],
		createdAt: at,
		editedAt: null,
		reactions: [],
		can: { edit: true, delete: true, react: true },
	};
}

/** The comment's thread line: on the day it is written, in the caller's time zone (`me.today`). */
export const commentLine = (
	comment: CommentView,
	day: SpendRow["spentOn"],
): Extract<ThreadItem, { type: "comment" }> => ({
	type: "comment",
	id: comment.id,
	day,
	at: comment.createdAt,
	comment,
});

/**
 * The caller's reaction turned on or off, as the server counts it: one of each per person, in
 * the order of `REACTIONS`, a count at zero left out. Changes the comment in place (a draft).
 */
export function toggleReaction(comment: CommentView, emoji: Reaction, on: boolean): void {
	const found = comment.reactions.find((reaction) => reaction.emoji === emoji);
	if (on && !found?.mine) {
		if (found) {
			found.count += 1;
			found.mine = true;
		} else {
			comment.reactions.push({ emoji, count: 1, mine: true });
		}
	} else if (!on && found?.mine) {
		found.count -= 1;
		found.mine = false;
	}
	const kept = comment.reactions.filter((reaction) => reaction.count > 0);
	kept.sort((a, b) => REACTIONS.indexOf(a.emoji) - REACTIONS.indexOf(b.emoji));
	comment.reactions.splice(0, comment.reactions.length, ...kept);
}

/**
 * Who owes whom pair by pair (a group with simplify off): the server's pairs, moved by the
 * changed debts of one currency, each pair netted to one direction, at zero left out. In the
 * server's order: by the payer's rank, then the payee's.
 */
function pairwise(
	pairs: ReadonlyArray<Transfer>,
	debts: ReadonlyArray<LedgerEntry>,
	currency: string,
	byRank: (a: string, b: string) => number,
): Transfer[] {
	// Above zero: `lo` owes `hi` (the server's groupPairs, keyed the same way).
	const sums = new Map<string, { lo: string; hi: string; amount: number }>();
	const add = (from: string, to: string, amount: number) => {
		const [lo, hi] = from < to ? [from, to] : [to, from];
		const key = `${lo}|${hi}`;
		const entry = sums.get(key) ?? { lo, hi, amount: 0 };
		entry.amount += from === lo ? amount : -amount;
		sums.set(key, entry);
	};
	for (const pair of pairs) add(pair.from, pair.to, pair.amount);
	for (const debt of debts) if (debt.currency === currency) add(debt.debtor, debt.creditor, debt.amount);
	return [...sums.values()]
		.filter((entry) => entry.amount !== 0)
		.map((entry) =>
			entry.amount > 0
				? { from: entry.lo, to: entry.hi, amount: entry.amount }
				: { from: entry.hi, to: entry.lo, amount: -entry.amount },
		)
		.sort((a, b) => byRank(a.from, b.from) || byRank(a.to, b.to));
}
