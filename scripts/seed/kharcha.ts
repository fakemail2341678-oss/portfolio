/**
 * Kharcha's demo accounts (`pnpm db:seed kharcha`, decision 0303, `pnpm dev:local` on a fresh database,
 * and the e2e harness): three people who share a group, a few expenses and one payment,
 * so splitting and balances have something to show from more than one side. Plain SQL
 * through an injected query (as ./core.ts), so it runs on node-postgres and is tested
 * on PGlite (tests/server/kharcha-seed.test.ts). Safe to run again: accounts and people are
 * kept, and the data is only written while the first account is in no group.
 *
 * The shares and the ledger rows come from Kharcha's own money core, the same code the
 * services run. Run by Node directly (type stripping): it imports only relative `.ts`
 * files that import nothing at run time.
 */
import { createHash } from "node:crypto";
import { expenseDebts, paymentDebt } from "../../src/features/kharcha/money/lib/ledger.ts";
import { computeShares, type Split } from "../../src/features/kharcha/money/lib/split.ts";
import {
	day,
	deleteAccounts,
	ensureAccount,
	firstId,
	type Seed,
	type SeedQuery,
	sqlStableId,
	stableId,
	VOLUME_DOMAIN,
} from "./kit.ts";

/** Kharcha's three demo accounts who share a group. */
export const KHARCHA_DEMO = [
	{ email: "asha@kharcha.example.com", name: "Asha Gurung", color: "teal" },
	{ email: "bikash@kharcha.example.com", name: "Bikash Thapa", color: "indigo" },
	{ email: "sita@kharcha.example.com", name: "Sita Rai", color: "amber" },
] as const;

/** Asha's account id, whose Spend the volume fills: the lists' query budgets read it (tests/utils/db-lists.ts). */
export const KHARCHA_VOLUME_USER = stableId("user", KHARCHA_DEMO[0].email);

const CURRENCY = "NPR";
/** Maya: in the trip, with an address and no account. */
const MAYA = "maya@kharcha.example.com";

/**
 * Asha's open invite to Maya, a friend in the trip without an account (Task 90): its link is
 * /app/kharcha/join/<this>, for the e2e review of the join page and for trying it locally.
 * A demo token: only its SHA-256 is stored, as for any invite.
 */
export const KHARCHA_DEMO_INVITE_TOKEN = "kharcha-demo-invite-token-000001";

type DemoExpense = {
	title: string;
	merchant?: string;
	/** Minor units of NPR (paisa). */
	amount: number;
	daysAgo: number;
	/** Index into KHARCHA_DEMO. */
	paidBy: number;
	/** In the shared group, or outside any. */
	group: boolean;
	split: (people: string[]) => Split;
};

const everyone = (people: string[]): Split => ({ method: "equal", people });

const EXPENSES: DemoExpense[] = [
	{ title: "Tourist bus tickets", amount: 360_000, daysAgo: 12, paidBy: 0, group: true, split: everyone },
	{ title: "Lakeside hotel, 2 nights", amount: 900_000, daysAgo: 11, paidBy: 1, group: true, split: everyone },
	{ title: "Dinner by the lake", amount: 410_190, daysAgo: 11, paidBy: 2, group: true, split: everyone },
	{
		title: "Boating on Phewa",
		amount: 150_000,
		daysAgo: 10,
		paidBy: 0,
		group: true,
		split: (people) => ({
			method: "shares",
			parts: people.map((person, index) => ({ person, weight: index === 1 ? 2 : 1 })),
		}),
	},
	{
		title: "Coffee",
		merchant: "Himalayan Java",
		amount: 56_000,
		daysAgo: 3,
		paidBy: 0,
		group: false,
		split: (people) => ({ method: "equal", people: people.slice(0, 2) }),
	},
	...KHARCHA_DEMO.map(
		(_, index): DemoExpense => ({
			title: "Groceries",
			merchant: "Bhat-Bhateni",
			amount: 245_000 + index * 12_500,
			daysAgo: 2 + index,
			paidBy: index,
			group: false,
			split: (people) => ({ method: "full", person: people[index] ?? "" }),
		}),
	),
];

/** Writes Kharcha's demo accounts, their group, expenses and payments; returns what it wrote. */
export async function seedKharcha(
	query: SeedQuery,
	{ passwordHash }: { passwordHash: string },
): Promise<{ accounts: number; expenses: number }> {
	let accounts = 0;
	const people: string[] = [];
	for (const person of KHARCHA_DEMO) {
		const { id: userId, created } = await ensureAccount(query, {
			email: person.email,
			name: person.name,
			passwordHash,
		});
		if (created) accounts += 1;
		// Their person: their own already, one waiting under their address, or a new one.
		let found = await query(`select "id" from "kh_person" where "user_id" = $1`, [userId]);
		if (found.rows.length === 0) {
			found = await query(
				`update "kh_person" set "user_id" = $1 where "email" = $2 and "user_id" is null returning "id"`,
				[userId, person.email],
			);
		}
		if (found.rows.length === 0) {
			found = await query(
				`insert into "kh_person" ("id", "user_id", "email", "display_name", "color") values ($5, $1, $2, $3, $4) returning "id"`,
				[userId, person.email, person.name, person.color, stableId("kharcha-person", person.email)],
			);
		}
		const personId = firstId(found.rows, "person");
		await query(
			`insert into "kh_profile" ("user_id", "person_id", "onboarded_at") values ($1, $2, now()) on conflict do nothing`,
			[userId, personId],
		);
		people.push(personId);
	}

	const [asha, bikash] = people;
	if (!asha || !bikash) throw new Error("kharcha seed: no people");
	// Written already when the trip is there, by its own id: the rows below have fixed ids, and Asha may
	// have left it (or her account was deleted and made again), which a membership wouldn't show.
	const trip = await query(`select 1 from "kh_group" where "id" = $1`, [stableId("kharcha-group", "Pokhara trip")]);
	if (trip.rows.length > 0) return { accounts, expenses: 0 };

	for (const owner of people) {
		for (const friend of people) {
			if (owner === friend) continue;
			await query(`insert into "kh_friend" ("owner_id", "friend_id") values ($1, $2) on conflict do nothing`, [
				owner,
				friend,
			]);
		}
	}

	const group = await query(
		`insert into "kh_group" ("id", "name", "kind", "color", "icon", "currency", "start_on", "end_on", "created_by")
		 values ($5, 'Pokhara trip', 'trip', 'teal', 'plane', $1, $3, $4, $2) returning "id"`,
		[CURRENCY, asha, day(-12), day(-9), stableId("kharcha-group", "Pokhara trip")],
	);
	const groupId = firstId(group.rows, "group");
	for (const [index, personId] of people.entries()) {
		await query(`insert into "kh_group_member" ("group_id", "person_id", "role") values ($1, $2, $3)`, [
			groupId,
			personId,
			index === 0 ? "owner" : "member",
		]);
	}
	await query(
		`insert into "kh_activity" ("group_id", "actor_id", "kind", "data") values ($1, $2, 'group.created', $3)`,
		[groupId, asha, JSON.stringify({ title: "Pokhara trip" })],
	);

	const ledger = async (
		source: "expense_id" | "payment_id",
		id: string,
		inGroup: boolean,
		debts: ReturnType<typeof expenseDebts>,
	) => {
		for (const debt of debts) {
			await query(
				`insert into "kh_ledger" ("${source}", "group_id", "debtor_id", "creditor_id", "amount_minor", "currency")
				 values ($1, $2, $3, $4, $5, $6)`,
				[id, inGroup ? groupId : null, debt.debtor, debt.creditor, debt.amount, CURRENCY],
			);
		}
	};

	for (const expense of EXPENSES) {
		const split = expense.split(people);
		const shares = computeShares(expense.amount, split);
		if (!shares.ok) throw new Error(`kharcha seed: ${expense.title}: ${shares.problem.code}`);
		const payer = people[expense.paidBy] ?? asha;
		const row = await query(
			`insert into "kh_expense" ("group_id", "created_by", "title", "merchant", "amount_minor", "currency", "spent_on", "split")
			 values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb) returning "id"`,
			[
				expense.group ? groupId : null,
				payer,
				expense.title,
				expense.merchant ?? "",
				expense.amount,
				CURRENCY,
				day(-expense.daysAgo),
				JSON.stringify(split),
			],
		);
		const expenseId = firstId(row.rows, "expense");
		await query(
			`insert into "kh_expense_payer" ("expense_id", "person_id", "amount_minor", "position") values ($1, $2, $3, 0)`,
			[expenseId, payer, expense.amount],
		);
		for (const [position, share] of shares.shares.entries()) {
			await query(
				`insert into "kh_expense_share" ("expense_id", "person_id", "owed_minor", "position") values ($1, $2, $3, $4)`,
				[expenseId, share.person, share.owed, position],
			);
		}
		await ledger(
			"expense_id",
			expenseId,
			expense.group,
			expenseDebts("expense", [{ person: payer, amount: expense.amount }], shares.shares),
		);
		// Outside a group, the thread of the two people on it (lower id first, as the table's check asks).
		const named = [...new Set([payer, ...shares.shares.map((share) => share.person)])].sort();
		const pair = !expense.group && named.length === 2 ? named : [null, null];
		await query(
			`insert into "kh_activity" ("group_id", "person_lo", "person_hi", "expense_id", "actor_id", "kind", "data")
			 values ($1, $2, $3, $4, $5, 'expense.created', $6)`,
			[expense.group ? groupId : null, pair[0], pair[1], expenseId, payer, JSON.stringify({ title: expense.title })],
		);
	}

	// Bikash paid Asha part of what he owed for the trip.
	const payment = await query(
		`insert into "kh_payment" ("group_id", "from_person", "to_person", "amount_minor", "currency", "method", "paid_on", "created_by")
		 values ($1, $2, $3, 100000, $4, 'eSewa', $5, $2) returning "id"`,
		[groupId, bikash, asha, CURRENCY, day(-8)],
	);
	const paymentId = firstId(payment.rows, "payment");
	await ledger("payment_id", paymentId, true, [paymentDebt(bikash, asha, 100_000)]);
	await query(
		`insert into "kh_activity" ("group_id", "payment_id", "actor_id", "kind") values ($1, $2, $3, 'payment.created')`,
		[groupId, paymentId, bikash],
	);

	// Maya: a member of the trip with an address and no account, invited by Asha.
	const maya = await query(
		`insert into "kh_person" ("id", "email", "display_name", "color", "created_by") values ($2, $3, 'Maya Tamang', 'pink', $1) returning "id"`,
		[asha, stableId("kharcha-person", MAYA), MAYA],
	);
	const mayaId = firstId(maya.rows, "person");
	await query(`insert into "kh_friend" ("owner_id", "friend_id") values ($1, $2), ($2, $1) on conflict do nothing`, [
		asha,
		mayaId,
	]);
	await query(`insert into "kh_group_member" ("group_id", "person_id", "role") values ($1, $2, 'member')`, [
		groupId,
		mayaId,
	]);
	await query(
		`insert into "kh_invite" ("person_id", "email", "invited_by", "group_id", "token_hash", "expires_at")
		 values ($1, $5, $2, $3, $4, now() + interval '14 days')`,
		[mayaId, asha, groupId, createHash("sha256").update(KHARCHA_DEMO_INVITE_TOKEN).digest("hex"), MAYA],
	);

	for (const personId of people) {
		await query(`update "kh_profile" set "rev" = "rev" + 1 where "person_id" = $1`, [personId]);
	}
	return { accounts, expenses: EXPENSES.length };
}

/** The demo people's ids, with Maya and the volume's invitees: what `reset` removes. */
const demoPeople = async (query: SeedQuery): Promise<string[]> => {
	const { rows } = await query(`select "id" from "kh_person" where "email" = any($1::text[]) or "email" like $2`, [
		[...KHARCHA_DEMO.map((person) => person.email), MAYA],
		`%@${VOLUME_DOMAIN}`,
	]);
	return rows.map((row) => String(row.id));
};

/**
 * Kharcha's big lists, made in bulk with stable ids: `size` personal expenses Asha paid (her feed
 * and its search) and `size` invites she sent to people without accounts (the admin's senders).
 */
async function kharchaVolume(query: SeedQuery, size: number): Promise<string> {
	const found = await query(`select "id" from "kh_person" where "email" = $1`, [KHARCHA_DEMO[0].email]);
	const ashaId = firstId(found.rows, "Asha (the seed runs before its volume)");
	const titles = ["Groceries", "Taxi", "Lunch", "Coffee", "Phone top-up", "Books"];
	const expenses = await query(
		`insert into "kh_expense" ("id", "created_by", "title", "merchant", "amount_minor", "currency", "spent_on", "split", "created_at", "updated_at")
		 select ${sqlStableId("'volume-kh-expense-' || g")}, $1,
			(array[${titles.map((title) => `'${title}'`).join(", ")}])[1 + g % ${titles.length}] || ' ' || g, 'Shop ' || (g % 50),
			1000 + (g % 500) * 100, 'NPR', $3::date - (g % 720), jsonb_build_object('method', 'full', 'person', $4::text),
			now() - (g || ' minutes')::interval, now() - (g || ' minutes')::interval
		 from generate_series(1, $2::int) g
		 on conflict do nothing`,
		[ashaId, size, day(0), ashaId],
	);
	await query(
		`insert into "kh_expense_payer" ("expense_id", "person_id", "amount_minor", "position")
		 select ${sqlStableId("'volume-kh-expense-' || g")}, $1, 1000 + (g % 500) * 100, 0
		 from generate_series(1, $2::int) g
		 on conflict do nothing`,
		[ashaId, size],
	);
	await query(
		`insert into "kh_expense_share" ("expense_id", "person_id", "owed_minor", "position")
		 select ${sqlStableId("'volume-kh-expense-' || g")}, $1, 1000 + (g % 500) * 100, 0
		 from generate_series(1, $2::int) g
		 on conflict do nothing`,
		[ashaId, size],
	);
	await query(
		`insert into "kh_person" ("id", "email", "display_name", "color", "created_by")
		 select ${sqlStableId("'volume-kh-person-' || g")}, 'invitee-' || g || '@${VOLUME_DOMAIN}', 'Invitee ' || g, 'teal', $1
		 from generate_series(1, $2::int) g
		 on conflict do nothing`,
		[ashaId, size],
	);
	const invites = await query(
		`insert into "kh_invite" ("id", "person_id", "email", "invited_by", "token_hash", "expires_at", "accepted_at", "created_at")
		 select ${sqlStableId("'volume-kh-invite-' || g")}, ${sqlStableId("'volume-kh-person-' || g")},
			'invitee-' || g || '@${VOLUME_DOMAIN}', $1, md5('volume-kh-invite-' || g), now() + interval '14 days',
			case when g % 4 = 0 then now() end, now() - (g || ' hours')::interval
		 from generate_series(1, $2::int) g
		 on conflict do nothing`,
		[ashaId, size],
	);
	// Open pages read again only when something was added.
	if ((expenses.rowCount ?? 0) + (invites.rowCount ?? 0) > 0)
		await query(`update "kh_profile" set "rev" = "rev" + 1 where "person_id" = $1`, [ashaId]);
	return `${expenses.rowCount ?? 0} expenses, ${invites.rowCount ?? 0} invites`;
}

/** Kharcha's three demo accounts who share a group; `--volume` fills a feed and the admin's senders. */
export const kharchaSeed: Seed = {
	name: "kharcha",
	about: "Kharcha's demo accounts (asha@, bikash@, sita@kharcha.example.com) who share a group",
	needsPassword: true,
	run: async ({ query, passwordHash }) => {
		const result = await seedKharcha(query, { passwordHash });
		return (
			`${result.accounts} new accounts; ` +
			(result.expenses > 0
				? `a group, ${result.expenses} expenses and a payment written`
				: "they share a group already; nothing written")
		);
	},
	reset: async (query) => {
		const people = await demoPeople(query);
		await query(`delete from "kh_group" where "created_by" = any($1::uuid[])`, [people]);
		await query(`delete from "kh_expense" where "created_by" = any($1::uuid[])`, [people]);
		await query(
			`delete from "kh_payment" where "from_person" = any($1::uuid[]) or "to_person" = any($1::uuid[]) or "created_by" = any($1::uuid[])`,
			[people],
		);
		// A demo person another account's expense or group still names stays, as a contact with no
		// account (as when a real account is deleted): deleting them would break that account's data.
		await query(
			`delete from "kh_person" p where p."id" = any($1::uuid[])
			 and not exists (select 1 from "kh_expense_payer" r where r."person_id" = p."id")
			 and not exists (select 1 from "kh_expense_share" r where r."person_id" = p."id")
			 and not exists (select 1 from "kh_share_tag" r where r."person_id" = p."id")
			 and not exists (select 1 from "kh_group_member" r where r."person_id" = p."id")
			 and not exists (select 1 from "kh_ledger" r where r."creditor_id" = p."id" or r."debtor_id" = p."id")`,
			[people],
		);
		await deleteAccounts(
			query,
			KHARCHA_DEMO.map((person) => person.email),
		);
	},
	volume: kharchaVolume,
};
