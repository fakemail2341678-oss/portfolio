/**
 * Server-only Drizzle client over node-postgres (TCP), per Neon's guidance for
 * Vercel Fluid compute and long-running Node servers. See docs/decisions/.
 */
import "@tanstack/react-start/server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { serverEnv } from "../env";
import { countQuery } from "../http/request-scope";
import { onShutdown } from "../http/shutdown";
import { errorFields, log } from "../log";
import { sessionLimits, withVerifiedSsl } from "./connection-string";
import { RetryingPool } from "./pool";
import * as schema from "./schema";

// learn:start client
/** The app's Drizzle database, with its pool. */
export type Database = NodePgDatabase<typeof schema> & { $client: Pool };

const createPool = () => {
	// Opening a connection is tried again when it may work in a moment (Neon waking); a query never is (0302).
	const pool = new RetryingPool({
		connectionString: withVerifiedSsl(serverEnv.DATABASE_URL),
		...sessionLimits(serverEnv.DATABASE_URL),
		// Neon's PgBouncer (the -pooler host) does the real pooling. Keep the client pool small.
		max: 5,
		// Production closes idle connections quickly (serverless). In dev a remote database is a
		// long TLS handshake away, so connections are kept for a few minutes between requests.
		idleTimeoutMillis: process.env.NODE_ENV === "production" ? 10_000 : 300_000,
		connectionTimeoutMillis: 10_000,
	});
	// An idle connection the server drops (Neon suspending its compute, a network blip) makes
	// the pool emit "error"; unheard, that is an uncaught `read ECONNRESET`. The pool has
	// already discarded the client and opens a fresh one for the next query (decision 0251).
	pool.on("error", (error) => log("warn", "db idle connection dropped", errorFields(error)));
	// On `docker stop`, after the requests and the background work: its open connections would
	// keep the process alive for idleTimeoutMillis, past Docker's SIGKILL (decision 0427).
	onShutdown("database pool", () => pool.end());
	return pool;
};

// Reuse one pool across dev hot reloads instead of leaking a new pool per edit.
const globalForDb = globalThis as typeof globalThis & { __appDbPool?: Pool };
const pool = globalForDb.__appDbPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.__appDbPool = pool;

// On Vercel Fluid, keeps the function alive until idle connections close. No-op elsewhere.
attachDatabasePool(pool);

/**
 * The app's database (the pool's Drizzle client). Code takes it from services, not this import.
 * Its logger only counts: each query adds one to the request's `db` line in `Server-Timing` (Task 124).
 */
export const db: Database = drizzle({ client: pool, schema, casing: "snake_case", logger: { logQuery: countQuery } });
// learn:end client
