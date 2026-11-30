/**
 * Runs the pending migrations when the Docker image starts (docs/guides/deployment.md, "Coolify";
 * decision 0344). The Dockerfile bundles this file with its dependencies into `.output/migrate.mjs`,
 * so the runtime image needs neither drizzle-kit nor the source.
 *
 * Plain Node over one pg connection: an advisory lock makes a second container that starts at the
 * same moment wait for the first one's migrations instead of running them twice. It uses
 * DATABASE_URL_UNPOOLED when set (a pooler can break DDL), like drizzle.config.ts.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { withVerifiedSsl } from "../../src/server/db/connection-string.ts";

/** Any fixed number: every container takes the same lock. */
const MIGRATION_LOCK = 3_440_001;

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
	process.stderr.write("migrate: DATABASE_URL is not set\n");
	process.exit(1);
}

const client = new pg.Client({ connectionString: withVerifiedSsl(url), connectionTimeoutMillis: 15_000 });
try {
	await client.connect();
	await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK]);
	const started = Date.now();
	await migrate(drizzle({ client }), { migrationsFolder: process.env.MIGRATIONS_DIR ?? "drizzle" });
	process.stdout.write(`migrate: up to date in ${Date.now() - started} ms\n`);
} catch (error) {
	process.stderr.write(`migrate: failed: ${error instanceof Error ? error.message : String(error)}\n`);
	process.exitCode = 1;
} finally {
	await client.end().catch(() => undefined);
}
