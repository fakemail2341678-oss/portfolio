import "@tanstack/react-start/server-only";

/** A read kept for a while: call it for the value, `clear()` to read again on the next call. */
export type CachedRead<T> = (() => Promise<T>) & { clear: () => void };

/**
 * `load`, run at most once per `ttl` per process (decision 0312: Marquee's and Chaal's
 * controls each wrote this, 0229 and 0254). Callers within the window share one promise,
 * even while it is pending. A failed read isn't kept: the next caller tries again.
 */
export function cachedRead<T>(load: () => Promise<T>, ttl: number, now: () => number = Date.now): CachedRead<T> {
	let entry: { value: Promise<T>; until: number } | undefined;
	const read = () => {
		if (!entry || now() >= entry.until) {
			const value = load();
			const current = { value, until: now() + ttl };
			entry = current;
			value.catch(() => {
				if (entry === current) entry = undefined;
			});
		}
		return entry.value;
	};
	return Object.assign(read, {
		clear: () => {
			entry = undefined;
		},
	});
}
