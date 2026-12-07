import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import type { TestProject } from "vitest/node";
import type { PostgresTarget } from "../utils/test-postgres.ts";

/**
 * Global setup of `pnpm test:postgres` (G34, decision 0402): the server tests once more, on the
 * Postgres the app runs on, not PGlite. Starts Postgres 17 in Docker (Testcontainers), runs every
 * migration from zero on a template database, and provides where it is: each createTestDb()
 * (tests/utils/test-db.ts) copies the template into a database of its own.
 *
 * The image is the one CI's e2e job runs as its database (ci.yml's `postgres:17` service). Its
 * default locale, en_US.utf8, sorts text by language rules; PGlite's is C and sorts by byte, so
 * an order that holds only on PGlite fails here. Durability is off (fsync and the rest): a database
 * is thrown away after its file, and the container after the run.
 */
const IMAGE = "postgres:17";
const TEMPLATE = "migrated";

export default async function setup(project: TestProject) {
	let container: Awaited<ReturnType<PostgreSqlContainer["start"]>>;
	try {
		container = await new PostgreSqlContainer(IMAGE)
			.withDatabase(TEMPLATE)
			.withCommand([
				"postgres",
				"-c",
				"fsync=off",
				"-c",
				"synchronous_commit=off",
				"-c",
				"full_page_writes=off",
				// Every worker's files hold pools of five; the default 100 is close at six workers.
				"-c",
				"max_connections=300",
			])
			.start();
	} catch (error) {
		throw new Error(
			"pnpm test:postgres needs Docker: start Docker Desktop, or run `pnpm gates --only=G34`, which starts it",
			{ cause: error },
		);
	}
	const pool = new pg.Pool({ connectionString: container.getConnectionUri(), max: 1 });
	try {
		await migrate(drizzle({ client: pool }), { migrationsFolder: "./drizzle" });
	} finally {
		// A database is copied only while nothing is connected to it.
		await pool.end();
	}
	const url = new URL(container.getConnectionUri());
	url.pathname = "/postgres";
	project.provide("postgres", { url: url.toString(), template: TEMPLATE } satisfies PostgresTarget);
	return async () => {
		await container.stop();
	};
}
