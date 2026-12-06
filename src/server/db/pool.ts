import "@tanstack/react-start/server-only";
import pg from "pg";
import { databaseError, isConnectionFailure } from "../http/errors";
import { errorFields, log } from "../log";

/** The database is starting or full (Neon waking a suspended compute): a new connection may work in a moment. */
const NOT_YET = new Set(["57P03", "53300"]);

/**
 * Whether opening a connection failed in a way a second try may fix: refused, reset or a
 * name that did not resolve, or Postgres saying it is not taking connections yet. Not the
 * pool's own wait for a free connection ("timeout exceeded when trying to connect"):
 * trying again would only wait as long once more.
 */
export const isRetryableConnectError = (error: unknown): boolean => {
	if (error instanceof Error && /timeout exceeded when trying to connect/i.test(error.message)) return false;
	return NOT_YET.has(databaseError(error)?.code ?? "") || isConnectionFailure(error);
};

// timer: the backoff between two tries to open a connection (a Pacer queue has no single delay)
const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * `connect()`, tried again after 100 and 200 ms (with jitter) when it failed in a way
 * `isRetryableConnectError` allows. Only opening a connection is tried again: a query whose
 * connection dropped may have run, so it is never sent twice (decision 0302).
 */
export async function connectWithRetry<T>(
	connect: () => Promise<T>,
	{ attempts = 3, sleep = defaultSleep }: { attempts?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<T> {
	for (let attempt = 1; ; attempt++) {
		try {
			return await connect();
		} catch (error) {
			if (attempt >= attempts || !isRetryableConnectError(error)) throw error;
			log("warn", "db connect retried", { attempt, ...errorFields(error) });
			// nosemgrep: ajinabraham.njsscan.crypto.crypto_node.node_insecure_random_generator -- retry jitter, not a secret
			await sleep(100 * 2 ** (attempt - 1) * (0.5 + Math.random()));
		}
	}
}

type ConnectCallback = (
	error: Error | undefined,
	client: pg.PoolClient | undefined,
	done: (release?: unknown) => void,
) => void;

/**
 * node-postgres' pool whose connections are opened through `connectWithRetry`. Both of the
 * pool's callers go through `connect`: Drizzle's transactions (the promise) and `pool.query`
 * (the callback).
 */
export class RetryingPool extends pg.Pool {
	override connect(): Promise<pg.PoolClient>;
	override connect(callback: ConnectCallback): void;
	override connect(callback?: ConnectCallback): Promise<pg.PoolClient> | undefined {
		const connected = connectWithRetry(() => super.connect());
		if (!callback) return connected;
		connected.then(
			(client) => callback(undefined, client, (release) => client.release(release as Error | boolean | undefined)),
			(error: Error) => callback(error, undefined, () => {}),
		);
		return undefined;
	}
}
