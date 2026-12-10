/**
 * A graceful stop of the Node server (Docker, Coolify; decision 0427). When `docker stop` sends
 * SIGTERM, srvx stops taking connections and waits up to 5 s (`SERVER_SHUTDOWN_TIMEOUT`) for the
 * requests in flight; then Nitro's `close` hook runs `shutdown()` (src/server/plugins/shutdown.ts):
 * it waits for the background work `waitUntil` started, then runs what `onShutdown` registered
 * (the database pool's `end`), so the process exits by itself before Docker's SIGKILL.
 *
 * The state lives on `globalThis`: the build has more than one copy of a server module (Nitro's
 * plugins and the app's SSR bundle each get one, decision 0370), and all of them must share it.
 */
import { waitUntil as platformWaitUntil } from "@vercel/functions";
import { errorFields, log } from "../log";

type ShutdownState = { pending: Set<Promise<unknown>>; closers: { name: string; close: () => Promise<unknown> }[] };

const KEY = Symbol.for("app.shutdown");
const scope = globalThis as typeof globalThis & { [KEY]?: ShutdownState };
scope[KEY] ??= { pending: new Set(), closers: [] };
const state: ShutdownState = scope[KEY];

// learn:start wait-until
/**
 * Runs `promise` in the background, after the answer (an email after a commit, a counter): Vercel's
 * `waitUntil`, and kept until it settles so that a graceful shutdown waits for it.
 */
export function waitUntil(promise: Promise<unknown>): void {
	state.pending.add(promise);
	// Handles the rejection here, so tracking never adds an unhandled rejection of its own (a
	// caller may handle `promise` elsewhere); one nobody caught is logged instead of reaching
	// process-errors.ts. Every caller in the app catches its own.
	promise.then(
		() => state.pending.delete(promise),
		(error: unknown) => {
			state.pending.delete(promise);
			log("error", "background task failed", errorFields(error));
		},
	);
	platformWaitUntil(promise);
}
// learn:end wait-until

/** Registers what a graceful shutdown closes after the background work: call it where the resource is created, once per resource. */
export function onShutdown(name: string, close: () => Promise<unknown>): void {
	state.closers.push({ name, close });
}

// timer: the most the shutdown waits for background work (a bound, not a debounce)
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms).unref());

/**
 * The shutdown's work: waits for the background promises (at most `backgroundMs`), then runs every
 * closer at once. Returns how many background promises were still running when it gave up.
 */
export async function shutdown({ backgroundMs = 3000 }: { backgroundMs?: number } = {}): Promise<number> {
	if (state.pending.size > 0) await Promise.race([Promise.allSettled([...state.pending]), sleep(backgroundMs)]);
	const left = state.pending.size;
	if (left > 0) log("warn", "shutdown left background work running", { left });
	await Promise.all(
		state.closers.map(({ name, close }) =>
			close().catch((error: unknown) => log("warn", "shutdown step failed", { step: name, ...errorFields(error) })),
		),
	);
	return left;
}
