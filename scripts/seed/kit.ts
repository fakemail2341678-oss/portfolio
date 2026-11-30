/**
 * The seed kit (decision 0303): what every seed in this folder shares, and the shape each one has.
 * `pnpm db:seed <name|all>` (scripts/db-seed.ts) runs them; the e2e harness, `pnpm dev:local` and
 * the server tests call the same seeds through `runSeed`.
 *
 * - **One shape.** A seed is a `Seed`: `run` writes the demo rows and is safe to run twice (stable
 *   ids, upserts, or "only while absent"); `reset` removes what `run` and `volume` wrote and nothing
 *   else of the owner's; `volume` writes the many rows `pnpm db:explain` and the query budgets read.
 * - **Plain SQL** through an injected `SeedQuery`, so a seed runs on node-postgres and on PGlite.
 * - **Run by Node directly** (type stripping): the seeds import only relative `.ts` files that import
 *   nothing at run time.
 * - **Days** count from the app's today in its zone (`day`), the same generator the guests' samples
 *   use (`addDays(todayInZone(APP_TIME_ZONE))`), not the database's `current_date` in UTC.
 */
import { createHash } from "node:crypto";
import { APP_TIME_ZONE, addDays, todayInZone } from "../../src/lib/i18n/date-only.ts";

/** A query on any Postgres: node-postgres' `client.query`, or PGlite's behind a small adapter. */
export type SeedQuery = (
	sql: string,
	params?: unknown[],
) => Promise<{ rows: Array<Record<string, unknown>>; rowCount: number | null }>;

/** What a seed's `run` gets. */
export type SeedContext = {
	query: SeedQuery;
	/** A Better Auth hash of the password every account the seed makes signs in with. */
	passwordHash: string;
	/** The admin seed's account (`--email`, `--name`); unused by the others. */
	admin?: { email: string; name: string };
};

/** A seed: the same shape for every layer (decision 0303). */
export type Seed = {
	/** Its name on the command line (`pnpm db:seed <name>`). */
	name: string;
	/** One line for `pnpm db:seed --help`. */
	about: string;
	/** Makes accounts, so it needs `--password` (or `DEMO_PASSWORD`). */
	needsPassword: boolean;
	/** Runs on production with `--production`: the admin seed alone (deployment.md; the image holds no seeds). */
	productionSafe?: boolean;
	/** Writes the demo rows; safe to run again. Returns one line for the log. */
	run: (context: SeedContext) => Promise<string>;
	/** Removes what `run` and `volume` wrote. A seed without one can't be reset. */
	reset?: (query: SeedQuery) => Promise<void>;
	/**
	 * Writes about `size` rows into each of the layer's big lists (`--volume`), for `pnpm db:explain`
	 * and the query budgets. Safe to run again: its rows have stable ids.
	 */
	volume?: (query: SeedQuery, size: number) => Promise<string>;
};

/** The default `--volume` size: rows per big list. */
export const VOLUME_SIZE = 20_000;

/** The address every volume account and message uses: `reset` finds them by it. */
export const VOLUME_DOMAIN = "volume.example.com";

/**
 * A stable id for a seeded row: a UUID made from its name, so a second run, another machine and the
 * e2e harness give the row the same id (`stableId("user", "editor@example.com")`).
 */
export const stableId = (...parts: ReadonlyArray<string | number>): string => {
	const hex = createHash("sha256")
		.update(`seed:${parts.join(":")}`)
		.digest("hex");
	// Version 8 ("custom") and the RFC 9562 variant, so it is a valid UUID of its own kind.
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${((Number.parseInt(hex.slice(16, 17), 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

/**
 * The SQL twin of `stableId` for rows made in bulk (`generate_series`): an md5 of the name, read as a
 * uuid. `sqlStableId("'volume-item-' || g")` inside a statement.
 */
export const sqlStableId = (expression: string): string => `md5('seed:' || ${expression})::uuid`;

/** The app's today plus `offset` days, as "YYYY-MM-DD" in the app's zone (what the guests' samples use). */
export const day = (offset: number, now: Date = new Date()): string => addDays(todayInZone(APP_TIME_ZONE, now), offset);

/** The `id` column of the first row, which the statement guarantees. */
export const firstId = (rows: ReadonlyArray<Record<string, unknown>>, what: string): string => {
	const id = rows[0]?.id;
	if (typeof id !== "string") throw new Error(`seed: no id returned for ${what}`);
	return id;
};

/**
 * An account that signs in with email and password: the user (verified) and its "credential"
 * account, with stable ids. An existing user keeps everything, password included.
 */
export async function ensureAccount(
	query: SeedQuery,
	{ email, name, passwordHash, role = "user" }: { email: string; name: string; passwordHash: string; role?: string },
): Promise<{ id: string; created: boolean }> {
	const existing = await query(`select "id" from "user" where "email" = $1`, [email]);
	const found = existing.rows[0]?.id;
	if (typeof found === "string") return { id: found, created: false };
	const id = stableId("user", email);
	await query(`insert into "user" ("id", "name", "email", "email_verified", "role") values ($1, $2, $3, true, $4)`, [
		id,
		name,
		email,
		role,
	]);
	// Better Auth's sign-in reads the hash from the "credential" account; updated_at has no database default.
	await query(
		`insert into "account" ("id", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
		 values ($1, $2, 'credential', $2, $3, now(), now())`,
		[stableId("account", email), id, passwordHash],
	);
	return { id, created: true };
}

/** Deletes the accounts with these addresses; their sessions, credentials and owned rows go by cascade. */
export async function deleteAccounts(query: SeedQuery, emails: ReadonlyArray<string>): Promise<void> {
	if (emails.length > 0) await query(`delete from "user" where "email" = any($1::text[])`, [emails]);
}

/** Is this run aimed at production? (Vercel's production deploys, or `NODE_ENV=production`.) */
export const isProduction = (env: Record<string, string | undefined>): boolean =>
	env.VERCEL_ENV === "production" || env.NODE_ENV === "production";

/**
 * Why these seeds may not run here, or null. Production needs the second flag, `--production`, and
 * then only takes the seeds marked `productionSafe`, never `--reset` or `--volume`.
 */
export function refusal(
	seeds: ReadonlyArray<Seed>,
	{
		production,
		allowProduction,
		reset,
		volume,
	}: {
		production: boolean;
		allowProduction: boolean;
		reset: boolean;
		volume: boolean;
	},
): string | null {
	if (!production) return null;
	if (!allowProduction) return "this looks like production (NODE_ENV or VERCEL_ENV); add --production if it is meant";
	if (reset || volume) return "--reset and --volume never run on production";
	const unsafe = seeds.filter((seed) => !seed.productionSafe).map((seed) => seed.name);
	return unsafe.length > 0 ? `demo data never goes to production: ${unsafe.join(", ")}` : null;
}

/** Runs one seed's parts in order (reset, run, volume), each in the caller's transaction. Returns the log lines. */
export async function runSeed(
	seed: Seed,
	context: SeedContext,
	{ reset = false, volume = 0 }: { reset?: boolean; volume?: number } = {},
): Promise<string[]> {
	const lines: string[] = [];
	if (reset) {
		if (!seed.reset) throw new Error(`seed ${seed.name} can't be reset`);
		await seed.reset(context.query);
		lines.push(`${seed.name}: reset`);
	}
	lines.push(`${seed.name}: ${await seed.run(context)}`);
	if (volume > 0 && seed.volume) lines.push(`${seed.name} volume: ${await seed.volume(context.query, volume)}`);
	return lines;
}
