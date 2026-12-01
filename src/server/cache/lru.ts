import "@tanstack/react-start/server-only";
import { errorFields, log } from "@/server/log";

/**
 * The server's in-process cache of upstream answers (decisions 0229 and 0255): LRU, a TTL
 * per read, stale-while-revalidate for one more TTL, and one call for concurrent readers
 * of a key. Marquee's TMDB answers and Chaal's Lichess answers use it, each with its own
 * keys (which carry the layer's cache epoch, so bumping it purges without touching this map).
 */

type Entry = { value: unknown; freshUntil: number; staleUntil: number; size: number };

/** How long an answer stays fresh: a fixed time, or one chosen by the answer (Chaal keeps "not found" shorter). */
export type Ttl<T> = number | ((value: T) => number);

/** A read's own rules. */
export type ReadOptions<T> = {
	/** How much room the value takes (a text's characters), against the cache's `maxSize`; nothing without it. */
	sizeOf?: (value: T) => number;
	/** How long past its TTL it may be served while it's refreshed: as long as the TTL, without it. */
	staleMs?: number;
};

export type LruCache = {
	/**
	 * The value for `key`: fresh from the map; stale (within a second TTL, or `staleMs`) from the
	 * map while `load` refreshes it in the background; otherwise from `load`, awaited.
	 */
	read: <T>(key: string, ttlMs: Ttl<T>, load: () => Promise<T>, options?: ReadOptions<T>) => Promise<T>;
	/** Whatever the map holds for `key`, however old (null when nothing): what a caller serves when it can't call upstream. */
	peek: <T>(key: string) => T | null;
	/** Drops `key`: what it holds is known to have changed. */
	forget: (key: string) => void;
	size: () => number;
};

export type LruOptions = {
	max?: number;
	/** The room all values together may take (their `sizeOf`); the least recently used go first. */
	maxSize?: number;
	now?: () => number;
	/** Named in the log line when a background refresh fails. */
	label?: string;
};

export function createLruCache({
	max = 2_000,
	maxSize = Number.POSITIVE_INFINITY,
	now = Date.now,
	label = "cache",
}: LruOptions = {}): LruCache {
	const entries = new Map<string, Entry>();
	const inFlight = new Map<string, Promise<unknown>>();
	let held = 0;

	const remove = (key: string) => {
		held -= entries.get(key)?.size ?? 0;
		entries.delete(key);
	};

	const refresh = <T>(key: string, ttl: Ttl<T>, load: () => Promise<T>, options: ReadOptions<T>): Promise<T> => {
		const running = inFlight.get(key);
		if (running) return running as Promise<T>;
		const started = load()
			.then((value) => {
				const ttlMs = typeof ttl === "function" ? ttl(value) : ttl;
				const size = options.sizeOf?.(value) ?? 0;
				remove(key);
				entries.set(key, {
					value,
					freshUntil: now() + ttlMs,
					staleUntil: now() + ttlMs + (options.staleMs ?? ttlMs),
					size,
				});
				held += size;
				for (const oldest of entries.keys()) {
					if (entries.size <= max && held <= maxSize) break;
					remove(oldest);
				}
				return value;
			})
			.finally(() => inFlight.delete(key));
		inFlight.set(key, started);
		return started;
	};

	return {
		size: () => entries.size,
		forget: remove,
		peek: <T>(key: string) => (entries.has(key) ? (entries.get(key)?.value as T) : null),
		read: async <T>(key: string, ttlMs: Ttl<T>, load: () => Promise<T>, options: ReadOptions<T> = {}) => {
			const entry = entries.get(key);
			if (entry && now() < entry.staleUntil) {
				// Reinserted: a Map iterates in insertion order, so its first key is the least recently used.
				entries.delete(key);
				entries.set(key, entry);
				if (now() >= entry.freshUntil) {
					refresh(key, ttlMs, load, options).catch((error) => {
						log("warn", `${label} background refresh failed`, { key, ...errorFields(error) });
					});
				}
				return entry.value as T;
			}
			return refresh(key, ttlMs, load, options);
		},
	};
}
