import "@tanstack/react-start/server-only";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Split } from "@/features/kharcha/money/lib/split";
import { KHARCHA_COLORS, type KharchaColor, type KharchaPerson } from "@/features/kharcha/types";
import { notFound } from "@/server/db/crud";
import {
	type KhPersonRow,
	khActivity,
	khExpense,
	khExpensePayer,
	khExpenseShare,
	khFriend,
	khGroupMember,
	khPerson,
	khProfile,
	user,
} from "@/server/db/schema";
import { inTransaction } from "@/server/db/transaction";
import type { Db, Tx } from "@/server/db/types";
import { writeLedger } from "./ledger";
import { mergeLists } from "./lists/repository";
import { bumpRevs } from "./rev";

/**
 * Kharcha's people (docs/guides/kharcha.md "People", decision 0277): the identity
 * everything else points at. A user's own person is made on first use; a contact is made
 * by whoever adds one; two people who turn out to be one are merged.
 */

/** A database or a transaction: reads take either. */
export type Conn = Db | Tx;

/** A colour for a new person, steady for the same seed. */
export const colorFor = (seed: string): KharchaColor => {
	let hash = 0;
	for (const char of seed) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1_000_003;
	return KHARCHA_COLORS[hash % KHARCHA_COLORS.length] ?? "teal";
};

export async function personOfUser(db: Conn, userId: string): Promise<KhPersonRow | null> {
	const [row] = await db.select().from(khPerson).where(eq(khPerson.userId, userId));
	return row ?? null;
}

/**
 * The user's own person, made on first use together with their profile. An account with
 * a verified address takes over the person somebody already made for that address (their
 * balances were waiting for them); an unverified or guest account never claims an address.
 */
export async function ensurePerson(db: Conn, userId: string): Promise<KhPersonRow> {
	const existing = await personOfUser(db, userId);
	if (existing) return existing;
	return inTransaction(db, async (tx) => {
		const [account] = await tx
			.select({ name: user.name, email: user.email, emailVerified: user.emailVerified, isAnonymous: user.isAnonymous })
			.from(user)
			.where(eq(user.id, userId));
		if (!account) throw notFound("User");
		const address = account.emailVerified && !account.isAnonymous ? account.email.trim().toLowerCase() : null;
		const own = { userId, displayName: account.name, color: colorFor(userId) };

		let person: KhPersonRow | null = null;
		if (address) {
			// Whoever added them by this address keeps the name they gave, not the account's.
			await tx.execute(sql`
				update kh_friend f set nickname = p.display_name
				from kh_person p
				where p.id = f.friend_id and p.email = ${address} and p.user_id is null
					and f.nickname = '' and p.display_name <> ${account.name}
			`);
			const [waiting] = await tx
				.update(khPerson)
				.set({ userId, displayName: account.name })
				.where(and(eq(khPerson.email, address), isNull(khPerson.userId)))
				.returning();
			person = waiting ?? null;
		}
		// A conflict is a request racing this one (the person exists by now), or the address
		// still on another account's person (then theirs is made without it).
		if (!person && address) {
			const [made] = await tx
				.insert(khPerson)
				.values({ ...own, email: address })
				.onConflictDoNothing()
				.returning();
			person = made ?? (await personOfUser(tx, userId));
		}
		if (!person) {
			const [made] = await tx.insert(khPerson).values(own).onConflictDoNothing().returning();
			person = made ?? (await personOfUser(tx, userId));
		}
		if (!person) throw notFound("Person");
		await tx.insert(khProfile).values({ userId, personId: person.id }).onConflictDoNothing();
		return person;
	});
}

/** A contact with a name only: private to `creatorId` until an address is added (Task 90). */
export async function insertContact(tx: Tx, creatorId: string, name: string): Promise<KhPersonRow> {
	const [row] = await tx
		.insert(khPerson)
		.values({ displayName: name, color: colorFor(`${creatorId}:${name}`), createdBy: creatorId })
		.returning();
	if (!row) throw notFound("Person");
	return row;
}

/**
 * The person with this address, made when nobody added it yet: one person per address, so
 * everyone who adds it shares them. Whether it already existed isn't told to the caller.
 */
export async function personByEmail(tx: Tx, creatorId: string, email: string, name: string): Promise<KhPersonRow> {
	const address = email.trim().toLowerCase();
	const [made] = await tx
		.insert(khPerson)
		.values({ email: address, displayName: name, color: colorFor(address), createdBy: creatorId })
		.onConflictDoNothing()
		.returning();
	if (made) return made;
	const [row] = await tx.select().from(khPerson).where(eq(khPerson.email, address));
	if (!row) throw notFound("Person");
	return row;
}

/** Makes two people friends, both ways; rows that exist stay as they are. */
export async function befriend(tx: Tx, pairs: ReadonlyArray<readonly [string, string]>): Promise<void> {
	const rows = pairs
		.filter(([a, b]) => a !== b)
		.flatMap(([a, b]) => [
			{ ownerId: a, friendId: b },
			{ ownerId: b, friendId: a },
		]);
	if (rows.length > 0) await tx.insert(khFriend).values(rows).onConflictDoNothing();
}

/**
 * People as the caller sees them: their own nickname for a friend when they set one, the
 * person's name otherwise. Addresses are never part of it.
 */
export function loadPeople(db: Conn, meId: string, ids: Iterable<string>): Promise<KharchaPerson[]> {
	return peopleBook(db, meId).load(ids);
}

/**
 * People for one read that names them in several parts (a thread's lines, cards, members
 * and mentions; Task 23): `load` is `loadPeople`'s answer and `handles` their own names
 * (what a mention shows), and each person is read once, the first time a part asks.
 */
export type PeopleBook = {
	load: (ids: Iterable<string>) => Promise<KharchaPerson[]>;
	handles: (ids: Iterable<string>) => Promise<Array<{ id: string; handle: string }>>;
};

/** A new PeopleBook for the caller `meId`, over `db` (the read's transaction). */
export function peopleBook(db: Conn, meId: string): PeopleBook {
	const known = new Map<string, { person: KharchaPerson; handle: string } | null>();
	const read = async (ids: Iterable<string>) => {
		const wanted = [...new Set(ids)];
		const missing = wanted.filter((id) => !known.has(id));
		if (missing.length > 0) {
			const rows = await db
				.select({ person: khPerson, nickname: khFriend.nickname })
				.from(khPerson)
				.leftJoin(khFriend, and(eq(khFriend.ownerId, meId), eq(khFriend.friendId, khPerson.id)))
				.where(inArray(khPerson.id, missing));
			for (const id of missing) known.set(id, null);
			for (const row of rows) {
				known.set(row.person.id, {
					person: personDto(row.person, meId, row.nickname ?? ""),
					handle: row.person.displayName,
				});
			}
		}
		return wanted.flatMap((id) => known.get(id) ?? []);
	};
	return {
		load: async (ids) => (await read(ids)).map((entry) => entry.person),
		handles: async (ids) => (await read(ids)).map((entry) => ({ id: entry.person.id, handle: entry.handle })),
	};
}

export const personDto = (row: KhPersonRow, meId: string, nickname = ""): KharchaPerson => ({
	id: row.id,
	name: nickname || row.displayName,
	color: row.color,
	isMe: row.id === meId,
	hasAccount: row.userId !== null,
});

/**
 * Two people who are one: every reference to `fromId` becomes `toId`, then `fromId` is
 * deleted, in the caller's transaction. Used when a guest becomes an account, when a
 * contact gets an address that already has a person, and when someone joins (Task 90).
 *
 * - Where both were on one expense, their payer rows and their shares are added up, the
 *   split becomes exact amounts (its inputs named two people who are now one), and the
 *   expense's debts are worked out again.
 * - What one owed the other is gone with the merge, and so is a payment between them.
 * - A group both were in keeps one membership: the owner's role, the earlier joining, and
 *   current if either was.
 * - The person who stays keeps their own nickname for a friend, their account and their
 *   address, and takes the other's where they had none.
 *
 * A table that points at people adds its lines here (tests/server/kharcha-people.test.ts
 * checks every reference).
 */
export async function mergePerson(tx: Tx, fromId: string, toId: string): Promise<void> {
	if (fromId === toId) return;
	const people = await tx
		.select()
		.from(khPerson)
		.where(inArray(khPerson.id, [fromId, toId]))
		.orderBy(khPerson.id)
		.for("update");
	const from = people.find((row) => row.id === fromId);
	const to = people.find((row) => row.id === toId);
	if (!from || !to) throw notFound("Person");
	// Everyone whose pages show the one who goes: their friends (a debt makes friends) and their groups' members.
	const related = [
		...(await tx.select({ id: khFriend.ownerId }).from(khFriend).where(eq(khFriend.friendId, fromId))),
		...(await tx
			.selectDistinct({ id: khGroupMember.personId })
			.from(khGroupMember)
			.where(
				inArray(
					khGroupMember.groupId,
					tx.select({ id: khGroupMember.groupId }).from(khGroupMember).where(eq(khGroupMember.personId, fromId)),
				),
			)),
	]
		.map((row) => row.id)
		.filter((id) => id !== fromId);

	// Expenses that name both, before anything moves.
	const ofFrom = await expensesNaming(tx, fromId);
	const all = [...new Set([...ofFrom.payers, ...ofFrom.shares])];
	const ofTo = await expensesNaming(tx, toId, all);
	const sharedIds = all.filter((expenseId) => ofTo.payers.has(expenseId) || ofTo.shares.has(expenseId));
	// Where both had a share, the split's inputs named two people who are now one.
	const resplit = new Set(sharedIds.filter((expenseId) => ofFrom.shares.has(expenseId) && ofTo.shares.has(expenseId)));

	// Payers and shares: add up where both have a row, then move the rest.
	// Where both had one, the one who stays keeps their own method and category (Task 89), else takes the other's.
	await tx.execute(sql`
		update kh_expense_payer t set amount_minor = t.amount_minor + f.amount_minor,
			method_id = coalesce(t.method_id, f.method_id)
		from kh_expense_payer f
		where f.expense_id = t.expense_id and f.person_id = ${fromId} and t.person_id = ${toId}
	`);
	await tx.execute(sql`
		delete from kh_expense_payer f using kh_expense_payer t
		where f.expense_id = t.expense_id and f.person_id = ${fromId} and t.person_id = ${toId}
	`);
	await tx.update(khExpensePayer).set({ personId: toId }).where(eq(khExpensePayer.personId, fromId));
	await tx.execute(sql`
		update kh_expense_share t set owed_minor = t.owed_minor + f.owed_minor,
			category_id = coalesce(t.category_id, f.category_id), duplicate_ok = t.duplicate_ok or f.duplicate_ok
		from kh_expense_share f
		where f.expense_id = t.expense_id and f.person_id = ${fromId} and t.person_id = ${toId}
	`);
	await tx.execute(sql`
		delete from kh_expense_share f using kh_expense_share t
		where f.expense_id = t.expense_id and f.person_id = ${fromId} and t.person_id = ${toId}
	`);
	// The split's inputs name people by id: everyone a split names has a share row, so these are all of them.
	await tx.execute(sql`
		update kh_expense set split = replace(split::text, ${fromId}, ${toId})::jsonb
		where id in (select expense_id from kh_expense_share where person_id = ${fromId})
	`);
	await tx.update(khExpenseShare).set({ personId: toId }).where(eq(khExpenseShare.personId, fromId));
	// A share's tags: both people's, on the one share.
	await tx.execute(sql`
		insert into kh_share_tag (expense_id, person_id, tag_id)
		select expense_id, ${toId}, tag_id from kh_share_tag where person_id = ${fromId}
		on conflict do nothing
	`);
	await tx.execute(sql`delete from kh_share_tag where person_id = ${fromId}`);

	// The ledger: a debt between the two is no debt; the rest changes hands.
	await tx.execute(sql`
		delete from kh_ledger
		where (debtor_id = ${fromId} and creditor_id = ${toId}) or (debtor_id = ${toId} and creditor_id = ${fromId})
	`);
	await tx.execute(sql`update kh_ledger set debtor_id = ${toId} where debtor_id = ${fromId}`);
	await tx.execute(sql`update kh_ledger set creditor_id = ${toId} where creditor_id = ${fromId}`);

	// Payments: one between the two paid nobody.
	await tx.execute(sql`
		delete from kh_payment
		where (from_person = ${fromId} and to_person = ${toId}) or (from_person = ${toId} and to_person = ${fromId})
	`);
	await tx.execute(sql`update kh_payment set from_person = ${toId} where from_person = ${fromId}`);
	await tx.execute(sql`update kh_payment set to_person = ${toId} where to_person = ${fromId}`);
	await tx.execute(sql`update kh_payment set created_by = ${toId} where created_by = ${fromId}`);
	await tx.execute(sql`update kh_expense set created_by = ${toId} where created_by = ${fromId}`);

	// Groups and memberships.
	await tx.execute(sql`update kh_group set created_by = ${toId} where created_by = ${fromId}`);
	await tx.execute(sql`
		update kh_group_member t set
			role = case when f.role = 'owner' then 'owner' else t.role end,
			joined_at = least(t.joined_at, f.joined_at),
			left_at = case when t.left_at is null or f.left_at is null then null else greatest(t.left_at, f.left_at) end
		from kh_group_member f
		where f.group_id = t.group_id and f.person_id = ${fromId} and t.person_id = ${toId}
	`);
	await tx.execute(sql`
		delete from kh_group_member f using kh_group_member t
		where f.group_id = t.group_id and f.person_id = ${fromId} and t.person_id = ${toId}
	`);
	await tx.execute(sql`update kh_group_member set person_id = ${toId} where person_id = ${fromId}`);

	// Friends: nobody is their own friend; where both rows exist, the one that stays wins.
	await tx.execute(sql`
		delete from kh_friend
		where (owner_id = ${fromId} and friend_id = ${toId}) or (owner_id = ${toId} and friend_id = ${fromId})
	`);
	await tx.execute(sql`
		update kh_friend t set nickname = f.nickname
		from kh_friend f
		where f.owner_id = ${fromId} and t.owner_id = ${toId} and f.friend_id = t.friend_id and t.nickname = ''
	`);
	await tx.execute(sql`
		delete from kh_friend f using kh_friend t
		where f.owner_id = ${fromId} and t.owner_id = ${toId} and f.friend_id = t.friend_id
	`);
	await tx.execute(sql`update kh_friend set owner_id = ${toId} where owner_id = ${fromId}`);
	await tx.execute(sql`
		update kh_friend t set nickname = f.nickname, hidden = t.hidden and f.hidden
		from kh_friend f
		where f.friend_id = ${fromId} and t.friend_id = ${toId} and f.owner_id = t.owner_id and t.nickname = ''
	`);
	await tx.execute(sql`
		delete from kh_friend f using kh_friend t
		where f.friend_id = ${fromId} and t.friend_id = ${toId} and f.owner_id = t.owner_id
	`);
	// Whoever knew the one who goes by its name keeps that name for the one who stays.
	if (from.displayName !== to.displayName) {
		await tx
			.update(khFriend)
			.set({ nickname: from.displayName })
			.where(and(eq(khFriend.friendId, fromId), eq(khFriend.nickname, "")));
	}
	await tx.execute(sql`update kh_friend set friend_id = ${toId} where friend_id = ${fromId}`);

	// History: the actor and the subject move; the thread of the two is no thread.
	await tx.update(khActivity).set({ actorId: toId }).where(eq(khActivity.actorId, fromId));
	await tx.update(khActivity).set({ subjectId: toId }).where(eq(khActivity.subjectId, fromId));
	await tx.execute(sql`
		delete from kh_activity
		where person_lo = least(${fromId}::uuid, ${toId}::uuid) and person_hi = greatest(${fromId}::uuid, ${toId}::uuid)
			and group_id is null and expense_id is null and payment_id is null
	`);
	await tx.execute(sql`
		update kh_activity set person_lo = null, person_hi = null
		where person_lo = least(${fromId}::uuid, ${toId}::uuid) and person_hi = greatest(${fromId}::uuid, ${toId}::uuid)
	`);
	await tx.execute(sql`
		update kh_activity set
			person_lo = least(case when person_lo = ${fromId} then person_hi else person_lo end, ${toId}::uuid),
			person_hi = greatest(case when person_lo = ${fromId} then person_hi else person_lo end, ${toId}::uuid)
		where person_lo = ${fromId} or person_hi = ${fromId}
	`);

	// Conversations (Task 92): comments, mentions and reactions move; the thread of the two is no thread.
	await tx.execute(sql`update kh_comment set author_id = ${toId} where author_id = ${fromId}`);
	await tx.execute(sql`
		update kh_comment set mentions = array_replace(mentions, ${fromId}::uuid, ${toId}::uuid)
		where ${fromId}::uuid = any(mentions)
	`);
	await tx.execute(sql`
		delete from kh_comment
		where person_lo = least(${fromId}::uuid, ${toId}::uuid) and person_hi = greatest(${fromId}::uuid, ${toId}::uuid)
	`);
	await tx.execute(sql`
		update kh_comment set
			person_lo = least(case when person_lo = ${fromId} then person_hi else person_lo end, ${toId}::uuid),
			person_hi = greatest(case when person_lo = ${fromId} then person_hi else person_lo end, ${toId}::uuid)
		where person_lo = ${fromId} or person_hi = ${fromId}
	`);
	await tx.execute(sql`
		insert into kh_reaction (comment_id, person_id, emoji, created_at)
		select comment_id, ${toId}, emoji, created_at from kh_reaction where person_id = ${fromId}
		on conflict do nothing
	`);
	await tx.execute(sql`delete from kh_reaction where person_id = ${fromId}`);
	// Read marks: the one who goes reads as the one who stays; a thread with them is the thread with the stayer.
	await tx.execute(sql`
		insert into kh_read (person_id, thread, read_at)
		select ${toId}, thread, read_at from kh_read where person_id = ${fromId}
		on conflict (person_id, thread) do update set read_at = greatest(kh_read.read_at, excluded.read_at)
	`);
	await tx.execute(sql`delete from kh_read where person_id = ${fromId}`);
	await tx.execute(sql`
		insert into kh_read (person_id, thread, read_at)
		select person_id, ${`f:${toId}`}, read_at from kh_read where thread = ${`f:${fromId}`}
		on conflict (person_id, thread) do update set read_at = greatest(kh_read.read_at, excluded.read_at)
	`);
	await tx.execute(sql`delete from kh_read where thread = ${`f:${fromId}`} or thread = 'f:' || person_id::text`);
	await tx.execute(sql`update kh_notification set actor_id = ${toId} where actor_id = ${fromId}`);
	await tx.execute(sql`update kh_notification set thread = ${`f:${toId}`} where thread = ${`f:${fromId}`}`);

	// Their own lists (Task 89): the same category, tag or method becomes one; the rest moves.
	await mergeLists(tx, fromId, toId);
	// Saved searches and imports (Task 93): they move, after the other's own.
	await tx.execute(sql`
		update kh_saved_search
		set owner_id = ${toId},
			position = position + (select coalesce(max(position), -1) + 1 from kh_saved_search where owner_id = ${toId})
		where owner_id = ${fromId}
	`);
	await tx.execute(sql`update kh_import set owner_id = ${toId} where owner_id = ${fromId}`);
	// Budgets and recurring expenses (Task 94): they move; where both had a budget for the
	// same category (merged above), currency and period, the stayer's wins.
	await tx.execute(sql`
		delete from kh_budget f using kh_budget t
		where f.owner_id = ${fromId} and t.owner_id = ${toId} and f.currency = t.currency and f.period = t.period
			and f.category_id is not distinct from t.category_id
	`);
	await tx.execute(sql`update kh_budget set owner_id = ${toId} where owner_id = ${fromId}`);
	await tx.execute(sql`update kh_recurring set owner_id = ${toId} where owner_id = ${fromId}`);
	// A template names people by id, as a split does.
	await tx.execute(sql`
		update kh_recurring set template = replace(template::text, ${fromId}, ${toId})::jsonb
		where template::text like '%' || ${fromId} || '%'
	`);

	// Invites (Task 90): one of the two sent the other invited nobody; the rest move.
	await tx.execute(sql`
		delete from kh_invite
		where (person_id = ${fromId} and invited_by = ${toId}) or (person_id = ${toId} and invited_by = ${fromId})
	`);
	await tx.execute(sql`update kh_invite set person_id = ${toId} where person_id = ${fromId}`);
	await tx.execute(sql`update kh_invite set invited_by = ${toId} where invited_by = ${fromId}`);

	// Contacts the one who goes had added.
	await tx
		.update(khPerson)
		.set({ createdBy: null })
		.where(and(eq(khPerson.id, toId), eq(khPerson.createdBy, fromId)));
	await tx.update(khPerson).set({ createdBy: toId }).where(eq(khPerson.createdBy, fromId));

	// The account, its profile and the address go to the one who stays, when it has none.
	const takeUser = from.userId !== null && to.userId === null;
	const takeEmail = from.email !== null && to.email === null;
	if (takeUser || takeEmail) {
		await tx
			.update(khPerson)
			.set({ ...(takeUser ? { userId: null } : {}), ...(takeEmail ? { email: null } : {}) })
			.where(eq(khPerson.id, fromId));
		await tx
			.update(khPerson)
			.set({ ...(takeUser ? { userId: from.userId } : {}), ...(takeEmail ? { email: from.email } : {}) })
			.where(eq(khPerson.id, toId));
		if (takeUser) await tx.update(khProfile).set({ personId: toId }).where(eq(khProfile.personId, fromId));
	}
	await tx.delete(khPerson).where(eq(khPerson.id, fromId));

	// Expenses that named both: the debts are worked out again, and where the split's inputs
	// can't be told apart any more, the split becomes the shares it gave.
	for (const expenseId of sharedIds) {
		if (resplit.has(expenseId)) {
			const shares = await tx
				.select({ person: khExpenseShare.personId, amount: khExpenseShare.owedMinor })
				.from(khExpenseShare)
				.where(eq(khExpenseShare.expenseId, expenseId))
				.orderBy(khExpenseShare.position);
			const split: Split = { method: "exact", parts: shares };
			await tx.execute(sql`update kh_expense set split = ${JSON.stringify(split)}::jsonb where id = ${expenseId}`);
		}
		const [expense] = await tx.select().from(khExpense).where(eq(khExpense.id, expenseId));
		if (expense) await writeLedger(tx, { expense });
	}
	await bumpRevs(tx, [toId, ...related]);
}

/** The expenses a person paid for and has a share of: all of them, or those among `among`. */
async function expensesNaming(tx: Tx, personId: string, among?: ReadonlyArray<string>) {
	if (among?.length === 0) return { payers: new Set<string>(), shares: new Set<string>() };
	const payers = await tx
		.selectDistinct({ id: khExpensePayer.expenseId })
		.from(khExpensePayer)
		.where(and(eq(khExpensePayer.personId, personId), among ? inArray(khExpensePayer.expenseId, among) : undefined));
	const shares = await tx
		.selectDistinct({ id: khExpenseShare.expenseId })
		.from(khExpenseShare)
		.where(and(eq(khExpenseShare.personId, personId), among ? inArray(khExpenseShare.expenseId, among) : undefined));
	return { payers: new Set(payers.map((row) => row.id)), shares: new Set(shares.map((row) => row.id)) };
}
