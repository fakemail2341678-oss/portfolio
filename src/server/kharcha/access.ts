import "@tanstack/react-start/server-only";
import { and, eq } from "drizzle-orm";
import { type Amount, type ExpenseCan, type GroupCan, TRASH_DAYS } from "@/features/kharcha/types";
import { ruleError } from "@/lib/errors";
import type { SessionCaller } from "@/lib/session";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import type { ImageStore } from "@/server/attachments/cloudinary";
import { notFound } from "@/server/db/crud";
import {
	type KhExpenseRow,
	type KhFriendRow,
	type KhGroupMemberRow,
	type KhGroupRow,
	type KhPaymentRow,
	type KhPersonRow,
	khExpense,
	khExpensePayer,
	khExpenseShare,
	khFriend,
	khGroup,
	khGroupMember,
	khPayment,
	khPerson,
} from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";
import { ensurePerson } from "./people";

/**
 * Who may do what in Kharcha (docs/guides/kharcha.md "Access", decision 0277): resolvers
 * that every service runs before anything else. What the caller can't see is NOT_FOUND
 * (as the apps, 0187); what they can see but not change is FORBIDDEN, with why (0204).
 *
 * | Caller                         | Personal expense | Shared, no group      | A group and what is in it        |
 * | Its owner or a participant     | everything       | everything            | —                                |
 * | A current group member         | —                | —                     | everything; removing and archiving are the owner's |
 *   (a payer-only group, Task 36: an expense or payment only for whoever paid it or is in it, and the owner)
 * | A former member                | —                | their own, as before  | the history up to leaving, read only |
 * | Anyone else, guests and admins | NOT_FOUND        | NOT_FOUND             | NOT_FOUND                        |
 *
 * An admin's `kharcha:` permissions open /admin/kharcha's counts, never anyone's data (0186).
 */

/** The caller, as `requireKharchaUser` puts them in the context. */
export type KharchaUser = SessionCaller;

/** An invite's email, handed over after its transaction commits (src/server/kharcha/invites/service.ts). */
export type InviteEmail = {
	to: string;
	locale: Locale;
	data: {
		inviter: string;
		group?: string | undefined;
		url: string;
		expiresInDays: number;
		unsubscribeUrl?: string | undefined;
	};
};

/** A reminder's email (Task 91), handed over after its transaction commits (src/server/kharcha/settle/service.ts). */
export type ReminderEmail = {
	to: string;
	locale: Locale;
	data: {
		sender: string;
		amounts: Amount[];
		payNote?: string | undefined;
		url: string;
		/** To someone without an account (Task 92): the one-click link that stops Kharcha's emails. */
		unsubscribeUrl?: string | undefined;
	};
};

/**
 * What a Kharcha service works with. Tests pass their own. `imageStore` is Cloudinary's
 * (receipts, Task 89): null when uploads aren't configured. `sendInvite` and `sendReminder`
 * send an invite's or a reminder's email in the background (Tasks 90 and 91); left out, the real one.
 * `deliver` emails instant notifications after the commit (Task 92): the middleware's sends
 * them in the background; left out, they wait for the daily digest.
 */
export type KharchaServices = {
	db: Db;
	user: KharchaUser;
	imageStore?: ImageStore | null;
	sendInvite?: (email: InviteEmail) => void;
	sendReminder?: (email: ReminderEmail) => void;
	deliver?: (ids: string[]) => void;
};

/** The caller as a person: who they are in every expense, group and balance. */
export type Me = KharchaUser & { personId: string; person: KhPersonRow };

type Conn = Db | Tx;

/** The caller's person, made on first use (src/server/kharcha/people.ts). */
export async function resolveMe(db: Conn, user: KharchaUser): Promise<Me> {
	const person = await ensurePerson(db, user.id);
	return { ...user, personId: person.id, person };
}

// learn:start group
export type GroupAccess = {
	group: KhGroupRow;
	member: KhGroupMemberRow;
	/** False once they left or were removed: the history up to then, read only. */
	current: boolean;
	can: GroupCan;
};

const groupAccess = (group: KhGroupRow, member: KhGroupMemberRow): GroupAccess => {
	const current = member.leftAt === null;
	return {
		group,
		member,
		current,
		can: { edit: current && group.archivedAt === null, manage: current && member.role === "owner" },
	};
};

/** The group, with the caller's place in it. NOT_FOUND unless they are or were a member. */
export async function resolveGroup(db: Conn, me: Me, groupId: string, what = "Group"): Promise<GroupAccess> {
	const [row] = await db
		.select({ group: khGroup, member: khGroupMember })
		.from(khGroup)
		.innerJoin(khGroupMember, and(eq(khGroupMember.groupId, khGroup.id), eq(khGroupMember.personId, me.personId)))
		.where(eq(khGroup.id, groupId));
	if (!row) throw notFound(what);
	return groupAccess(row.group, row.member);
}

/** Why a member can't change the group now: they left it, or it is archived. */
const groupRefusal = (access: GroupAccess, action: string) =>
	access.current
		? ruleError("FORBIDDEN", `Kharcha group archived: ${action}`, m.kharcha_error_group_archived())
		: ruleError("FORBIDDEN", `Kharcha former member: ${action}`, m.kharcha_error_left_group());

/**
 * Refuses what the caller may see but not do in a group: `edit` (its expenses, payments,
 * members and details) needs a current member and a group that isn't archived; `manage`
 * (removing someone, archiving and restoring) needs its owner.
 */
export function assertGroupCan(access: GroupAccess, action: keyof GroupCan): void {
	if (!access.current) throw groupRefusal(access, action);
	if (action === "manage") {
		if (!access.can.manage) {
			throw ruleError("FORBIDDEN", "Kharcha: the group owner's", m.kharcha_error_owner_only());
		}
		return;
	}
	if (!access.can.edit) throw groupRefusal(access, action);
}
// learn:end group

/** Whether a trashed row can still be restored (the daily job purges it after). */
const inTrashWindow = (deletedAt: Date, now: Date) =>
	now.getTime() - deletedAt.getTime() <= TRASH_DAYS * 24 * 60 * 60 * 1000;

// learn:start payer
/** What someone may do to an expense or a payment they can see. */
const sourceCan = (editable: boolean, deletedAt: Date | null): ExpenseCan => ({
	edit: editable && deletedAt === null,
	delete: editable && deletedAt === null,
	restore: editable && deletedAt !== null,
});

/**
 * `held`: the group's "only the payer or the owner" setting (Task 36, decision 0445) keeps
 * the caller from changing it; they can still see it, comment and react.
 */
type SourceAccess = { group: GroupAccess | null; can: ExpenseCan; held: boolean };

/**
 * Whether the group's "only the payer or the owner" setting applies to the caller: it is on
 * and they don't own the group. Then an expense is theirs to change only if they paid it, a
 * payment only if they made or received it.
 */
const payerOnlyFor = (group: GroupAccess) => group.group.settings.payerOnly === true && group.member.role !== "owner";

/** The caller's access to a group's expense, with the group's payer-only setting checked (one query when it is on). */
export async function groupExpenseAccess(
	db: Conn,
	me: Me,
	expense: KhExpenseRow,
	group: GroupAccess,
): Promise<ExpenseAccess> {
	let held = false;
	if (group.can.edit && payerOnlyFor(group)) {
		const [paid] = await db
			.select({ id: khExpensePayer.personId })
			.from(khExpensePayer)
			.where(and(eq(khExpensePayer.expenseId, expense.id), eq(khExpensePayer.personId, me.personId)));
		held = !paid;
	}
	return { expense, group, held, can: sourceCan(group.can.edit && !held, expense.deletedAt) };
}

/** The caller's access to a group's payment, with the group's payer-only setting checked. */
export function groupPaymentAccess(me: Me, payment: KhPaymentRow, group: GroupAccess): PaymentAccess {
	const held =
		group.can.edit && payerOnlyFor(group) && payment.fromPerson !== me.personId && payment.toPerson !== me.personId;
	return { payment, group, held, can: sourceCan(group.can.edit && !held, payment.deletedAt) };
}
// learn:end payer

/**
 * A group's expense or payment as the caller reaches it: a current member everything, a
 * former member what was there when they left. NOT_FOUND for the rest.
 */
async function throughGroup(db: Conn, me: Me, groupId: string, createdAt: Date, what: string): Promise<GroupAccess> {
	const group = await resolveGroup(db, me, groupId, what);
	if (!group.current && group.member.leftAt && createdAt > group.member.leftAt) throw notFound(what);
	return group;
}

export type ExpenseAccess = SourceAccess & { expense: KhExpenseRow };

/**
 * The expense, with what the caller may do to it. NOT_FOUND unless they are on it (a payer
 * or a share), or it is in a group of theirs. One in the trash stays reachable for 30 days
 * by those who could edit it, to restore it.
 */
export async function resolveExpense(db: Conn, me: Me, expenseId: string, now = new Date()): Promise<ExpenseAccess> {
	const [expense] = await db.select().from(khExpense).where(eq(khExpense.id, expenseId));
	if (!expense) throw notFound("Expense");
	if (expense.deletedAt && !inTrashWindow(expense.deletedAt, now)) throw notFound("Expense");
	if (expense.groupId) {
		const group = await throughGroup(db, me, expense.groupId, expense.createdAt, "Expense");
		return groupExpenseAccess(db, me, expense, group);
	}
	const [paid] = await db
		.select({ id: khExpensePayer.personId })
		.from(khExpensePayer)
		.where(and(eq(khExpensePayer.expenseId, expenseId), eq(khExpensePayer.personId, me.personId)));
	const [owes] = paid
		? [paid]
		: await db
				.select({ id: khExpenseShare.personId })
				.from(khExpenseShare)
				.where(and(eq(khExpenseShare.expenseId, expenseId), eq(khExpenseShare.personId, me.personId)));
	if (!owes) throw notFound("Expense");
	return { expense, group: null, held: false, can: sourceCan(true, expense.deletedAt) };
}

export type PaymentAccess = SourceAccess & { payment: KhPaymentRow };

/** The payment, with what the caller may do to it: one they made or received, or one in a group of theirs. */
export async function resolvePayment(db: Conn, me: Me, paymentId: string, now = new Date()): Promise<PaymentAccess> {
	const [payment] = await db.select().from(khPayment).where(eq(khPayment.id, paymentId));
	if (!payment) throw notFound("Payment");
	if (payment.deletedAt && !inTrashWindow(payment.deletedAt, now)) throw notFound("Payment");
	if (payment.groupId) {
		const group = await throughGroup(db, me, payment.groupId, payment.createdAt, "Payment");
		return groupPaymentAccess(me, payment, group);
	}
	if (payment.fromPerson !== me.personId && payment.toPerson !== me.personId) throw notFound("Payment");
	return { payment, group: null, held: false, can: sourceCan(true, payment.deletedAt) };
}

/** Whether the caller may talk in an expense's thread: one a payer-only group keeps from them stays open (Task 36). */
export const talkable = (access: ExpenseAccess) =>
	access.can.edit || (access.held && access.expense.deletedAt === null);

/**
 * A trash or a restore sent again after it landed (decision 0328): the row is already where
 * the caller sends it, and they may still act on it (the restore or the delete back). The
 * services answer with the row and write nothing, so a lost answer tried again isn't refused
 * as "in the trash" and leaves one line of history.
 */
export const trashRepeat = (access: SourceAccess, deleted: boolean): boolean =>
	deleted ? access.can.restore : access.can.delete;

/**
 * Refuses what the caller may see but not do to an expense or a payment, with why: they
 * left its group, the group is archived, or it is (or isn't) in the trash.
 */
export function assertSourceCan(access: SourceAccess, action: keyof ExpenseCan): void {
	if (access.can[action]) return;
	if (access.group && !access.group.can.edit) throw groupRefusal(access.group, action);
	if (access.held) throw ruleError("FORBIDDEN", `Kharcha payer only: ${action}`, m.kharcha_error_payer_only());
	throw action === "restore"
		? ruleError("FORBIDDEN", "Kharcha: not in the trash", m.kharcha_error_not_in_trash())
		: ruleError("FORBIDDEN", "Kharcha: in the trash", m.kharcha_error_in_trash());
}

export type FriendAccess = { person: KhPersonRow; friend: KhFriendRow };

/** One of the caller's friends. NOT_FOUND for anyone else, whoever they are. */
export async function resolveFriend(db: Conn, me: Me, personId: string): Promise<FriendAccess> {
	const [row] = await db
		.select({ person: khPerson, friend: khFriend })
		.from(khFriend)
		.innerJoin(khPerson, eq(khPerson.id, khFriend.friendId))
		.where(and(eq(khFriend.ownerId, me.personId), eq(khFriend.friendId, personId)));
	if (!row) throw notFound("Person");
	return row;
}
