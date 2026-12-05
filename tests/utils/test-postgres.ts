import { randomBytes } from "node:crypto";
import pg from "pg";
import { inject } from "vitest";

/**
 * The real Postgres of `pnpm test:postgres` (G34, decision 0402): tests/setup/postgres.ts starts it
 * in Docker, migrates a template database from zero, and provides where it is. Absent in the other
 * projects, which run on PGlite.
 */
export type PostgresTarget = {
	/** A superuser's URL to the server's `postgres` database, for creating and dropping databases. */
	url: string;
	/** The database the migrations ran on, copied for each createTestDb(). */
	template: string;
};

declare module "vitest" {
	interface ProvidedContext {
		postgres?: PostgresTarget;
	}
}

/**
 * The raw SQL a test runs beside Drizzle: PGlite's client, or the same two calls over a pool on
 * real Postgres. `query` sends one statement with parameters; `exec` sends a script of statements.
 */
export type TestClient = {
	query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
	exec(sql: string): Promise<unknown>;
};

/** Where `pnpm test:postgres` runs its tests; undefined when they run on PGlite. */
export const postgresTarget = (): PostgresTarget | undefined => inject("postgres");

/** Runs one statement as the superuser on the server's `postgres` database. */
async function asSuperuser(target: PostgresTarget, sql: string) {
	const client = new pg.Client({ connectionString: target.url });
	await client.connect();
	try {
		await client.query(sql);
	} finally {
		await client.end();
	}
}

/**
 * A database of its own on the real Postgres, with a pool on it the size of the app's (src/server/db/
 * client.ts): a copy of the migrated template, or empty for a test that runs the migrations itself.
 * `close()` ends the pool and drops the database.
 */
export async function newPostgresDatabase(target: PostgresTarget, from: "template" | "empty") {
	const name = `t_${randomBytes(8).toString("hex")}`;
	// Without a template Postgres copies template1, which holds nothing but the public schema.
	await asSuperuser(target, `create database "${name}"${from === "template" ? ` template "${target.template}"` : ""}`);
	const url = new URL(target.url);
	url.pathname = `/${name}`;
	const pool = new pg.Pool({ connectionString: url.toString(), max: 5 });
	// A test that ends mid-query leaves the pool's idle clients to a dropped database; unheard, the
	// "error" they emit is an uncaught exception in the next file of the worker.
	pool.on("error", () => {});
	const client: TestClient = {
		query: async <T>(sql: string, params?: unknown[]) => {
			const result = await pool.query(sql, params);
			return { rows: result.rows as T[], affectedRows: result.rowCount ?? undefined };
		},
		// The simple protocol (no parameters) takes many statements, run as one transaction.
		exec: (sql: string) => pool.query(sql),
	};
	return {
		pool,
		client,
		close: async () => {
			await pool.end();
			await asSuperuser(target, `drop database if exists "${name}" with (force)`);
		},
	};
}
