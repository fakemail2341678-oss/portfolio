/**
 * The local development database used by `pnpm dev:local` and `pnpm setup:local`:
 * PGlite (Postgres in WebAssembly) stored in .data/pglite and served over TCP,
 * so the app, drizzle-kit and `pg` use it like any Postgres (decision 0155).
 *
 * The first start migrates and seeds an admin, the demo data and Taskline's demo team; later starts only
 * apply new migrations (and write the portfolio's content while there is none).
 * Delete .data/pglite to start over.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { hashPassword } from "better-auth/crypto"; // @taskline
import { E2E } from "../../e2e/harness/config.ts";
import { prepareDatabase } from "../../e2e/harness/database.ts";
import { servePglite } from "../../e2e/harness/pglite-server.ts";
import { seedTaskline } from "../seed/taskline.ts"; // @taskline
import { newPglite } from "./pglite.ts";

/** Where `pnpm dev:local` keeps its PGlite database between runs. */
export const LOCAL_DB_DIR = ".data/pglite";
/**
 * Written once the first start's seeds have run. The folder alone can't say so: PGlite makes it before
 * the seeds, so a first start killed halfway would never seed. The seeds are safe to run again.
 */
const SEEDED_MARK = ".data/pglite.seeded";
/** Signs in on a freshly seeded local database (the e2e harness's users). */
export const LOCAL_ADMIN = { email: E2E.users.admin.email, password: E2E.password };

/**
 * What to do when PGlite won't open .data/pglite. It says only "PGlite failed to initialize properly",
 * and the usual cause is a PGlite on a new Postgres major (0.6 is Postgres 19): a data directory opens
 * only in the major that wrote it, which its PG_VERSION file names.
 */
const openFailure = () => {
	const versionFile = join(LOCAL_DB_DIR, "PG_VERSION");
	const made = existsSync(versionFile) ? ` was made by Postgres ${readFileSync(versionFile, "utf8").trim()} and` : "";
	// PGlite's `exports` leave package.json out, so it is read from disk.
	const { version } = JSON.parse(readFileSync("node_modules/@electric-sql/pglite/package.json", "utf8"));
	return (
		`${LOCAL_DB_DIR}${made} could not be opened by PGlite ${version}. ` +
		`If PGlite was upgraded, move ${LOCAL_DB_DIR} and ${SEEDED_MARK} aside (or delete them) ` +
		"and run pnpm dev:local again: it creates, migrates and seeds a new database."
	);
};

/**
 * Applies new migrations to a local database (`dev:local`'s, `dev:pg`'s) and, when `fresh`, seeds it:
 * the admin, the demo data and Taskline's demo team, all with the e2e password.
 */
export async function prepareLocalData(url: string, fresh: boolean) {
	const database = await prepareDatabase(url, { reset: false, seed: fresh });
	// taskline:start
	// Taskline's demo team, with the same password (pnpm db:seed taskline on another database).
	if (fresh) await seedTaskline(database.query, { passwordHash: await hashPassword(E2E.password) });
	// taskline:end
	await database.close();
}

/** Starts `dev:local`'s PGlite database behind a Postgres socket on `port`: migrated, and seeded the first time. */
export async function startLocalDatabase({ port = Number(process.env.LOCAL_DB_PORT ?? 54320) } = {}) {
	const fresh = !existsSync(LOCAL_DB_DIR) || !existsSync(SEEDED_MARK);
	mkdirSync(".data", { recursive: true });
	const db = newPglite({ dataDir: LOCAL_DB_DIR });
	await db.waitReady.catch((error: unknown) => {
		throw new Error(openFailure(), { cause: error });
	});
	const served = await servePglite(db, { port });
	const url = `postgresql://postgres:postgres@127.0.0.1:${served.port}/postgres`;
	await prepareLocalData(url, fresh);
	if (fresh) writeFileSync(SEEDED_MARK, `${new Date().toISOString()}\n`);
	return {
		url,
		fresh,
		/** Closes connections, then the database (which writes everything to .data/pglite). */
		stop: async () => {
			await served.stop();
			await db.close();
		},
	};
}
