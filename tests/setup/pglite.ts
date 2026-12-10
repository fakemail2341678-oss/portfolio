import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { TestProject } from "vitest/node";
import { newPglite } from "../../scripts/lib/pglite.ts";

/**
 * Global setup of the server and fuzz projects: one migrated PGlite data directory for the
 * whole run, which every createTestDb() loads (tests/utils/test-db.ts).
 *
 * Starting PGlite runs Postgres' initdb (about 1.5 s); loading a ready data
 * directory takes about 0.4 s, and no file has to migrate. The snapshot is kept in
 * node_modules/.cache and rebuilt only when drizzle/ or PGlite's version changes.
 */
declare module "vitest" {
	interface ProvidedContext {
		/** Path of the migrated PGlite data directory (a tarball), for loadDataDir. */
		pgliteSnapshot: string;
	}
}

const MIGRATIONS = "./drizzle";
const CACHE_DIR = "node_modules/.cache/vitest-pglite";
/** Its `exports` leave package.json out, so it is read from disk. */
const PGLITE_PACKAGE = "node_modules/@electric-sql/pglite/package.json";

/**
 * The migrations and the PGlite version: a data directory opens only in the Postgres major
 * that wrote it (PGlite 0.6 is Postgres 19 and fails to start on 0.5's Postgres 18 snapshot).
 */
const snapshotHash = () => {
	const hash = createHash("sha256");
	hash.update(`pglite ${JSON.parse(readFileSync(PGLITE_PACKAGE, "utf8")).version}\n`);
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else hash.update(path).update(readFileSync(path));
		}
	};
	walk(MIGRATIONS);
	return hash.digest("hex").slice(0, 16);
};

export default async function setup(project: TestProject) {
	const snapshot = join(CACHE_DIR, `migrated-${snapshotHash()}.tar.gz`);
	if (!existsSync(snapshot)) {
		const client = newPglite();
		await migrate(drizzle({ client }), { migrationsFolder: MIGRATIONS });
		const dump = await client.dumpDataDir("gzip");
		await client.close();
		mkdirSync(CACHE_DIR, { recursive: true });
		// Written aside, then renamed: a run stopped mid-write (or another process reading it now) never
		// leaves a half tarball under the final name, which every later run would load.
		const partial = `${snapshot}.${process.pid}.tmp`;
		writeFileSync(partial, Buffer.from(await dump.arrayBuffer()));
		renameSync(partial, snapshot);
	}
	project.provide("pgliteSnapshot", snapshot);
}
