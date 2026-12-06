import "@tanstack/react-start/server-only";
import { PgTransaction, type PgTransactionConfig } from "drizzle-orm/pg-core";
import { databaseError } from "../http/errors";
import { errorFields, log } from "../log";
import type { Db, Tx } from "./types";

/**
 * Two transactions that could not both commit: Postgres rolled this one back, and the
 * same work can run again from the start (serialization_failure, deadlock_detected).
 */
const RETRYABLE = new Set(["40001", "40P01"]);

/** Whether a failed transaction can run again: it lost a race, and nothing of it was kept. */
export const isRetryableTransactionError = (error: unknown): boolean => RETRYABLE.has(databaseError(error)?.code ?? "");

/** inTransaction's options: Postgres' transaction settings, the attempts and the wait between them. */
export type TransactionOptions = PgTransactionConfig & {
	/** Runs in all, the first included (3). A transaction whose work calls out of the app sets 1. */
	attempts?: number;
	/** Waits before a run again, for tests (a short backoff with jitter). */
	sleep?: (ms: number) => Promise<void>;
};

// timer: the backoff between two runs of a transaction that lost a race (a Pacer queue has no single delay)
const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The one way to run a transaction (decision 0302): `work` commits whole or not at all, and a
 * transaction that lost a race (a serialization failure or a deadlock) runs again, up to
 * `attempts` times, after 20, 40… ms with jitter. `work` must therefore do nothing outside the
 * database that a second run would repeat: hand emails and calls out to after the commit
 * (`deliverAfter`, 0286).
 *
 * Inside a transaction (`db` is a `Tx`) it opens a savepoint instead and never runs again: a
 * lost race aborts the outer transaction, whose own `inTransaction` runs it again.
 *
 *   return inTransaction(db, async (tx) => {
 *     const row = await repo.insertThing(tx, input);
 *     await repo.bumpCount(tx, input.parentId);
 *     return row;
 *   });
 */
export async function inTransaction<T>(
	db: Db,
	work: (tx: Tx) => Promise<T>,
	{ attempts = 3, sleep = defaultSleep, ...config }: TransactionOptions = {},
): Promise<T> {
	const settings = Object.keys(config).length > 0 ? config : undefined;
	// A savepoint takes no settings: the outer transaction's isolation holds.
	if (db instanceof PgTransaction) return db.transaction(work);
	for (let attempt = 1; ; attempt++) {
		try {
			return await db.transaction(work, settings);
		} catch (error) {
			if (attempt >= attempts || !isRetryableTransactionError(error)) throw error;
			log("warn", "transaction retried", { attempt, ...errorFields(error) });
			// nosemgrep: ajinabraham.njsscan.crypto.crypto_node.node_insecure_random_generator -- retry jitter, not a secret
			await sleep(20 * 2 ** (attempt - 1) * (0.5 + Math.random()));
		}
	}
}
