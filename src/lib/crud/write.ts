import { AsyncRetryer } from "@tanstack/pacer/async-retryer";
import type { DbClient, Transaction } from "@tanstack/react-db";
import { onlineManager } from "@tanstack/react-query";
import { v7 } from "uuid";
import { isAppError, isRefusal } from "@/lib/errors";
import { markKey } from "./write-marks";

/**
 * The write engine (docs/guides/state.md, "Writes", decision 0304), with no React: what
 * useCrudMutation runs around every write. It implements state.md, "Which writes are optimistic":
 *
 * - **A change shows at once** in a TanStack DB transaction that stays open until the
 *   server has answered (`openChange`): the server's rows replace it, or DB puts the
 *   rows back.
 * - **Two kinds of failure** (`failureKind`): *refused* (an AppError under 500: the
 *   server said no, nothing was written) rolls back at once; *unknown* (the network,
 *   a timeout, a 5xx, a lost race) keeps the change and tries again (`sendWithRetry`),
 *   which is safe because creates carry the client's id and edits their version.
 * - **One write at a time per row** (`inOrder`): a write waits for the earlier writes
 *   on its rows, and an edit queued behind another sends the version that one
 *   returned (`chainVersion`), so two fast edits never conflict with each other.
 */

/** Refused: the server answered no and wrote nothing. Unknown: it may or may not have written. */
// learn:start failure
export type WriteFailure = "refused" | "unknown";

/**
 * How a failed write ends. An AppError under 500 is a refusal, except a lost
 * race inside the database (reason "retry"), which wrote nothing and may be sent again.
 * Anything else (fetch failed, a timeout, a 5xx) is unknown.
 */
export const failureKind = (error: unknown): WriteFailure =>
	isRefusal(error) && error.reason !== "retry" ? "refused" : "unknown";

/**
 * A new row's id, made on the client (UUIDv7: time-ordered, so new rows land at the end
 * of the primary key's index). A create sends it, so the optimistic row is the final row
 * and sending the same create twice makes one row (the server checks the format,
 * `clientIdSchema`).
 */
export const newId = (): string => v7();
// learn:end failure

// --- The change ------------------------------------------------------------------------------

/** A write's change to the collections, open until the server has answered. */
// learn:start change
export type OpenChange = {
	/** The rows it changed, as mark keys (`markKey`), and the ones it inserted. */
	rows: ReadonlyArray<string>;
	created: ReadonlyArray<string>;
	/**
	 * The row ids it changed, whichever collections hold them: one id is one row, even when
	 * the change shows it in several collections (a Taskline task in its panel and its views).
	 */
	ids: ReadonlyArray<string>;
	/** True once DB rolled it back: by `undo`, or because an earlier write on its rows was undone. */
	readonly undone: boolean;
	/** The server's rows are in the collections: drop the change (they replace it). */
	keep: () => void;
	/** Put the rows back as the collections had them (and every later open change on them). */
	undo: () => void;
};

/**
 * Applies `change` (collection inserts, updates, deletes) in a new DB transaction and
 * leaves it pending: the rows show the change at once and keep it until `keep` or `undo`.
 * Pending, not committed: undoing one rolls back the later pending changes on the same
 * rows with it (DB's cascade), which is what makes a refused write drop the writes that
 * were queued on top of it.
 */
export function openChange(db: DbClient, change: () => void): OpenChange {
	const transaction: Transaction = db.createTransaction({ autoCommit: false, mutationFn: async () => undefined });
	// A change nobody awaits must not become an unhandled rejection.
	transaction.when("settled").catch(() => undefined);
	try {
		transaction.mutate(change);
	} catch (error) {
		transaction.rollback();
		throw error;
	}
	const rows = transaction.mutations.map((mutation) => markKey(mutation.collection.id, mutation.key));
	const created = transaction.mutations
		.filter((mutation) => mutation.type === "insert")
		.map((mutation) => markKey(mutation.collection.id, mutation.key));
	return {
		rows: [...new Set(rows)],
		created,
		ids: [...new Set(transaction.mutations.map((mutation) => String(mutation.key)))],
		get undone() {
			return transaction.state === "failed";
		},
		keep: () => {
			if (transaction.state === "pending") void transaction.commit().catch(() => undefined);
		},
		undo: () => {
			if (transaction.state === "pending") transaction.rollback();
		},
	};
}
// learn:end change

// --- One write at a time per row -------------------------------------------------------------

/** Per row: the end of the last write queued on it. */
// learn:start order
const tails = new Map<string, Promise<void>>();
/** Per row, while writes are queued on it: what the last one returned (`chainVersion` reads it). */
const answers = new Map<string, unknown>();

/**
 * Runs `job` once every write queued earlier on any of `rows` has settled, and remembers
 * what it returned for the next one. Rows with no write queued run at once; writes on
 * other rows never wait. (A lock per row, not a Pacer queue: a bulk write waits on
 * several rows at once, which one queue per row can't express.)
 */
export function inOrder<T>(rows: ReadonlyArray<string>, job: () => Promise<T>): Promise<T> {
	const earlier = rows.flatMap((row) => {
		const tail = tails.get(row);
		return tail ? [tail] : [];
	});
	const run = (earlier.length > 0 ? Promise.all(earlier).then(job) : job()).then((answer) => {
		for (const row of rows) answers.set(row, carried(answers.get(row), answer));
		return answer;
	});
	const done = run.then(
		() => undefined,
		() => undefined,
	);
	for (const row of rows) tails.set(row, done);
	void done.then(() => {
		for (const row of rows) {
			// The last write on the row: nothing queued behind it needs its answer.
			if (tails.get(row) === done) {
				tails.delete(row);
				answers.delete(row);
			}
		}
	});
	return run;
}
// learn:end order

/**
 * What a row's next write chains from: `answer`, with the version an earlier answer on the
 * row had when this one has none. A last-write-wins change (a status set on a versioned
 * task, decision 0305) may answer without the version, and the edit queued behind it must
 * still send the one the edit before that returned.
 */
// learn:start chain
function carried(earlier: unknown, answer: unknown): unknown {
	if (!isRecord(earlier) || !isRecord(answer)) return answer;
	const missing = VERSION_FIELDS.filter((field) => !(field in answer) && field in earlier);
	if (missing.length === 0) return answer;
	const kept: Record<string, unknown> = { ...answer };
	for (const field of missing) kept[field] = earlier[field];
	return kept;
}

/** The answer of the write before this one on `row`, while one is queued (else undefined). */
export const previousAnswer = (row: string): unknown => answers.get(row);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Both kinds of version the app's rows carry: `updatedAt` (decision 0122) and `version` (`saveVersioned`). */
const VERSION_FIELDS = ["updatedAt", "version"] as const;

/**
 * An edit queued behind another edit of the same row was built from the version both
 * started from; send the version the earlier one returned instead, so the server sees a
 * chain and not a conflict. Both version kinds of the app: `updatedAt` (an ISO string,
 * decision 0122) and `version` (an integer, `saveVersioned`). Only ever moves forward,
 * and only when the earlier answer is the same row.
 */
export function chainVersion<T>(variables: T, previous: unknown): T {
	if (!isRecord(variables) || !isRecord(previous)) return variables;
	if ("id" in variables && "id" in previous && variables.id !== previous.id) return variables;
	const next: Record<string, unknown> = { ...variables };
	let changed = false;
	for (const field of VERSION_FIELDS) {
		const mine = variables[field];
		const theirs = previous[field];
		if (typeof mine === typeof theirs && (typeof mine === "string" || typeof mine === "number")) {
			if ((theirs as typeof mine) > mine) {
				next[field] = theirs;
				changed = true;
			}
		}
	}
	return changed ? (next as T) : variables;
}
// learn:end chain

// --- Trying again ----------------------------------------------------------------------------

/** How an unknown failure is tried again: exponential waits from `baseWait`, at most `maxWait`, `attempts` tries in all. */
// learn:start retry
export type RetryPolicy = { attempts: number; baseWait: number; maxWait: number };

/** Four tries over about seven seconds (1, 2 and 4 seconds between them), not counting time offline. */
export const RETRY: RetryPolicy = { attempts: 4, baseWait: 1000, maxWait: 8000 };

/** Resolves once the browser is online (Query's onlineManager follows the online and offline events). */
export const whenOnline = (): Promise<void> =>
	onlineManager.isOnline()
		? Promise.resolve()
		: new Promise((resolve) => {
				const stop = onlineManager.subscribe((online) => {
					if (!online) return;
					stop();
					resolve();
				});
			});

/**
 * Marks the browser offline when a request failed with no answer from the server while the
 * browser says it has no network. Query's onlineManager starts online and learns only from the
 * `online` and `offline` events, so a page opened with no network (an installed app's saved copy)
 * would count itself online; the two signals agreeing correct it, and the `online` event undoes it
 * (decision 0474). `navigator.onLine` alone is not trusted: Chromium has false negatives.
 */
export function noteOffline(error: unknown): void {
	if (isAppError(error) || typeof navigator === "undefined" || navigator.onLine !== false) return;
	onlineManager.setOnline(false);
}

/**
 * Sends a write, trying again after an unknown failure (TanStack Pacer's AsyncRetryer) and
 * never after a refusal. While the browser is offline a try waits for the network, so time
 * offline doesn't use up the tries. Rejects with the refusal, or with the last unknown
 * failure after the last try.
 */
export async function sendWithRetry<T>(send: () => Promise<T>, policy: RetryPolicy = RETRY): Promise<T> {
	const retryer = new AsyncRetryer(
		async () => {
			await whenOnline();
			return send().catch((error: unknown) => {
				noteOffline(error);
				throw error;
			});
		},
		{
			backoff: "exponential",
			baseWait: policy.baseWait,
			maxWait: policy.maxWait,
			jitter: 0.2,
			// A refusal ends it at once: the tries are the ones made so far.
			maxAttempts: ({ store: { state } }) =>
				state.lastError && failureKind(state.lastError) === "refused" ? state.currentAttempt : policy.attempts,
			// Throws the error the loop stopped on, whichever try it was.
			throwOnError: true,
		},
	);
	return (await retryer.execute()) as T;
}
// learn:end retry
