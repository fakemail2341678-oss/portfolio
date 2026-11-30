#!/usr/bin/env node
/**
 * The one entry for every seed (decision 0303; the seeds are in scripts/seed/).
 *
 *   pnpm db:seed all --password "a-long-password"            # every demo seed, safe to run again
 *   pnpm db:seed taskline --reset --password "…"             # remove Taskline's demo rows, then write them again
 *   pnpm db:seed all --volume --password "…"                 # and 20,000 rows in each big list (db:explain's data)
 *   pnpm db:seed admin --email you@example.com --name "You" --password "…"
 *
 * Passwords come from `--password` (or DEMO_PASSWORD; ADMIN_* for the admin). Everything runs in one
 * transaction: a failing seed writes nothing. On production (NODE_ENV or VERCEL_ENV) it refuses
 * unless `--production` is given too, and then runs only the admin seed, never `--reset` or `--volume`.
 * Run `pnpm db:migrate` first.
 */
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { hashPassword } from "better-auth/crypto";
import pg from "pg";
// A plain TypeScript module without imports: Node strips its types.
import { withVerifiedSsl } from "../src/server/db/connection-string.ts";
import { SEEDS, seedsNamed } from "./seed/index.ts";
import { isProduction, refusal, runSeed, VOLUME_SIZE } from "./seed/kit.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		password: { type: "string" },
		email: { type: "string" },
		name: { type: "string" },
		reset: { type: "boolean", default: false },
		volume: { type: "boolean", default: false },
		size: { type: "string" },
		production: { type: "boolean", default: false },
		help: { type: "boolean", short: "h", default: false },
	},
	strict: true,
});

const usage = () =>
	[
		"Usage: pnpm db:seed <name|all> [--password <password>] [--reset] [--volume [--size <rows>]] [--production]",
		"       pnpm db:seed admin --email <email> --name <name> --password <password>",
		"",
		"Seeds:",
		...SEEDS.map((seed) => `  ${seed.name.padEnd(10)} ${seed.about}`),
		"  all        every seed but admin",
		"",
		"--password    the accounts' password, 12 characters or more (default DEMO_PASSWORD; ADMIN_PASSWORD for admin)",
		"--reset       remove what the seed wrote before writing it again",
		`--volume      also write about --size rows (default ${VOLUME_SIZE.toLocaleString("en")}) into each big list`,
		"--production  needed with NODE_ENV or VERCEL_ENV production; allows only the admin seed",
	].join("\n");

if (values.help || positionals.length === 0) {
	console.log(usage());
	process.exit(values.help ? 0 : 1);
}

const seeds = positionals.flatMap((name) => {
	const found = seedsNamed(name);
	if (!found) {
		console.error(`db:seed: no seed named "${name}".\n\n${usage()}`);
		process.exit(1);
	}
	return found;
});
const isAdmin = seeds.some((seed) => seed.name === "admin");
const size = values.size ? Number(values.size) : VOLUME_SIZE;
const password =
	values.password ?? (isAdmin ? process.env.ADMIN_PASSWORD : undefined) ?? process.env.DEMO_PASSWORD ?? "";
const admin = {
	email: (values.email ?? process.env.ADMIN_EMAIL ?? "").trim().toLowerCase(),
	name: (values.name ?? process.env.ADMIN_NAME ?? "Admin").trim(),
};

const problems: string[] = [];
const refused = refusal(seeds, {
	production: isProduction(process.env),
	allowProduction: values.production,
	reset: values.reset,
	volume: values.volume,
});
if (refused) problems.push(refused);
if (!process.env.DATABASE_URL) problems.push("DATABASE_URL");
if (seeds.some((seed) => seed.needsPassword) && password.length < 12)
	problems.push("a --password (or DEMO_PASSWORD) of at least 12 characters");
if (isAdmin && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email)) problems.push("a valid --email (or ADMIN_EMAIL)");
if (isAdmin && !admin.name) problems.push("a non-empty --name (or ADMIN_NAME)");
if (values.reset && seeds.some((seed) => !seed.reset))
	problems.push(`seeds that can be reset (not ${seeds.filter((seed) => !seed.reset).map((seed) => seed.name)})`);
if (values.volume && !(Number.isInteger(size) && size > 0)) problems.push("a whole --size above 0");
if (problems.length) {
	console.error(`db:seed: ${problems.join("; ")}.`);
	process.exit(1);
}

const client = new pg.Client({ connectionString: withVerifiedSsl(process.env.DATABASE_URL ?? "") });
await client.connect();
try {
	const passwordHash = password ? await hashPassword(password) : "";
	const context = { query: (sql: string, params?: unknown[]) => client.query(sql, params), passwordHash, admin };
	await client.query("begin");
	const lines: string[] = [];
	for (const seed of seeds) {
		lines.push(...(await runSeed(seed, context, { reset: values.reset, volume: values.volume ? size : 0 })));
	}
	await client.query("commit");
	for (const line of lines) console.log(`db:seed ${line}.`);
} catch (error) {
	await client.query("rollback");
	console.error("db:seed failed, nothing written:", error instanceof Error ? error.message : error);
	process.exitCode = 1;
} finally {
	await client.end();
}
