/**
 * pnpm dev:local: the dev server on a local database that keeps its data
 * (decision 0155). Every query is a local call instead of a round trip to a
 * remote Neon database, which is what makes `pnpm dev` feel slow from far away.
 *
 * - Database: PGlite in .data/pglite (scripts/lib/local-db.ts), on
 *   127.0.0.1:LOCAL_DB_PORT (default 54320). New migrations are applied on every
 *   start; the first start also seeds an admin and the demo data, and any start
 *   writes the portfolio's demo content while there is none (0176).
 * - pnpm dev:pg (`--pg`, decision 0482): Postgres 17 in Docker instead
 *   (scripts/lib/docker-db.ts), on 127.0.0.1:DEV_PG_PORT (default 54321), kept in
 *   the volume portfolio-dev-pg; the container stops with the dev server.
 * - Everything else (email, Sentry, PostHog, Cloudinary…) comes from .env, as
 *   with `pnpm dev`. For no outside services at all, use `pnpm dev:offline`.
 */
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { ensureDevMessages } from "./lib/dev-messages.ts";
import { DEV_PG, startDockerDatabase } from "./lib/docker-db.ts";
import { LOCAL_ADMIN, LOCAL_DB_DIR, startLocalDatabase } from "./lib/local-db.ts";

const { values } = parseArgs({ options: { pg: { type: "boolean", default: false } }, strict: true });
const name = values.pg ? "pg" : "local";
const database = values.pg ? await startDockerDatabase() : await startLocalDatabase();
const where = values.pg ? `${DEV_PG.image} in ${DEV_PG.container} (volume ${DEV_PG.volume})` : LOCAL_DB_DIR;
console.log(`[${name}] database: ${where} on ${database.url}${database.fresh ? " (new: migrated and seeded)" : ""}`);
if (database.fresh) console.log(`[${name}] sign in as ${LOCAL_ADMIN.email} / ${LOCAL_ADMIN.password}`);

ensureDevMessages();
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "dev", "--port", "3000"], {
	stdio: "inherit",
	// DATABASE_URL_UNPOOLED is cleared so drizzle-kit and the app agree on the local database.
	env: { ...process.env, DATABASE_URL: database.url, DATABASE_URL_UNPOOLED: "" },
});

// Ctrl+C reaches Vite too, whose exit calls this again: one stop, every caller waiting on it, so the
// process never exits while the database is still being written.
let stopping: Promise<void> | undefined;
const stop = (code: number) => {
	stopping ??= (async () => {
		vite.kill();
		await database.stop();
		process.exit(code);
	})();
	return stopping;
};
vite.on("exit", (code) => void stop(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => void stop(0));
