/**
 * The e2e database: the committed migrations, an admin and every demo seed (`scripts/seed/`, the
 * rows `pnpm db:seed all` writes, decision 0303), every account with the password in config.ts.
 * A fresh database also gets a user of the old Expenses app, moved into Kharcha by its migration.
 */
import { randomUUID } from "node:crypto"; // @kharcha
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { migrationsUntil } from "../../scripts/lib/migrations.ts"; // @kharcha
import { PORTFOLIO_FIXTURES } from "../../scripts/lib/portfolio-fixtures.ts"; // @portfolio
import { adminSeed } from "../../scripts/seed/core.ts";
import { DEMO_SEEDS } from "../../scripts/seed/index.ts";
import { runSeed, type SeedQuery } from "../../scripts/seed/kit.ts";
import { seedPortfolio } from "../../scripts/seed/portfolio.ts"; // @portfolio
import { E2E } from "./config.ts";

/**
 * Connects, empties the database (a real Postgres may hold an earlier run), migrates and seeds.
 * `seed: false` only migrates (pnpm dev:local on a database it already seeded), and
 * writes the portfolio's content if there is none yet (so `/` is never empty). `fixtures` adds the
 * portfolio's test rows (articles, a job, quotes; decision 0340) for the e2e review; dev servers leave them out.
 */
export async function prepareDatabase(
	connectionString: string,
	options: { reset: boolean; seed?: boolean; fixtures?: boolean },
) {
	// `fixtures` is the portfolio's: read on its own line, which pnpm strip-demo removes with it.
	const { reset, seed = true } = options;
	const client = new pg.Client({ connectionString });
	await client.connect();
	if (reset) {
		await client.query(
			"drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public",
		);
	}
	const passwordHash = seed ? await hashPassword(E2E.password) : "";
	const query: SeedQuery = (sql, params) => client.query(sql, params);
	if (seed) await moveExpensesUser(client, query, passwordHash); // @kharcha
	await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });

	await seedPortfolio(query, options.fixtures ? { with: PORTFOLIO_FIXTURES } : {}); // @portfolio
	if (!seed) return { query, close: () => client.end() };
	await query("begin");
	const context = { query, passwordHash, admin: { email: E2E.users.admin.email, name: E2E.users.admin.name } };
	await adminSeed.run(context);
	// The admin first: Taskline's seed makes every admin a member of its team.
	for (const each of DEMO_SEEDS) await runSeed(each, context);
	await query("commit");
	return { query, close: () => client.end() };
}
// kharcha:start

/** The migration that moved the Expenses app into Kharcha (Task 95, decision 0289). */
const EXPENSES_MOVED = "0056_expenses_to_kharcha";

/**
 * On a fresh database, the migrations first stop before Expenses moved into Kharcha, and an
 * Expenses user (`E2E.users.moved`) is written with a category, two expenses and a budget; the
 * rest of the migrations then move them, as they will a real one (e2e/flows/kharcha.spec.ts).
 */
async function moveExpensesUser(client: pg.Client, query: SeedQuery, passwordHash: string) {
	const { rows } = await query(`select to_regclass('drizzle.__drizzle_migrations') as "table"`);
	if (rows[0]?.table) return;
	const before = migrationsUntil(EXPENSES_MOVED);
	try {
		await migrate(drizzle({ client }), { migrationsFolder: before.folder });
	} finally {
		before.remove();
	}
	const userId = randomUUID();
	const category = randomUUID();
	await query(`insert into "user" ("id", "name", "email", "email_verified") values ($1, $2, $3, true)`, [
		userId,
		E2E.users.moved.name,
		E2E.users.moved.email,
	]);
	await query(
		`insert into "account" ("id", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
		 values ($1, $2, 'credential', $2, $3, now(), now())`,
		[randomUUID(), userId, passwordHash],
	);
	await query(
		`insert into "expense_category" ("id", "owner_id", "name", "color", "icon") values ($1, $2, 'Trekking', 'slate', 'plane')`,
		[category, userId],
	);
	await query(
		`insert into "expense_transaction" ("owner_id", "category_id", "amount_minor", "currency", "occurred_on", "note") values
		 ($1, $2, 300000, 'NPR', '2026-03-05', 'Trek permit'), ($1, null, 2500, 'USD', '2026-03-06', 'Map')`,
		[userId, category],
	);
	await query(
		`insert into "expense_budget" ("owner_id", "category_id", "month", "currency", "amount_minor") values ($1, $2, '2026-03-01', 'NPR', 500000)`,
		[userId, category],
	);
}
// kharcha:end
