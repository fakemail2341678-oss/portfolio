import { failureKind, newId, noteOffline } from "./write";

/**
 * The outbox (docs/guides/state.md, "Kept on this device"; decision 0474): a create kept in
 * IndexedDB from the moment it shows until the server has answered, so a create made offline
 * survives a reload or a closed tab and is sent from the next page that opens. Creates only: each
 * carries the browser's id (`newId`) and its service finds a repeat (`insertOnce`, `repeatOf`), so
 * sending one twice makes one row. Kharcha's expenses and payments use it.
 *
 * - **The page that made it sends it** (useCrudMutation's `outbox`): the entry is kept while the
 *   write runs and deleted when it ends, whatever the ending. It outlives the write only when the
 *   page goes away first.
 * - **Web Locks pick one sender.** A write holds its entry's lock (`outbox:<id>`) while it runs, and
 *   the browser frees it when the page goes. `send` takes `outbox:send` if no other tab holds it,
 *   then each entry whose lock is free, so no entry is sent from two tabs at once.
 * - **Private:** an entry names the user who made it; only that user's are sent or shown, another
 *   user signing in drops them (`keepOnlyFor`) and signing out deletes them all (`clear`).
 *
 * No React; `outbox()` is the browser's, and tests build their own with `createOutbox`.
 */

/** A create kept on this device until the server has it. */
export type OutboxEntry = {
	/** The entry's own id (the lock is named after it). */
	id: string;
	/** Which sender sends it: a product's name for the write ("kharcha.expense"). */
	kind: string;
	/** The id of the user who made it: only their session sends it. */
	owner: string;
	/** The server function's input, as the page sent it. */
	variables: unknown;
	/** When it was made (ms since the epoch); entries are sent in this order. */
	at: number;
};

/** A kept write while it runs: `end` deletes the entry once the write has ended, any way it did. */
export type KeptWrite = { end: () => Promise<void> };

/** What useCrudMutation's `outbox` option takes: keeps the write's input until the write ends. */
export type KeepWrite<TVariables> = (variables: TVariables) => Promise<KeptWrite>;

/** Each kind's sender: the server function, called with the kept input. */
export type OutboxSenders = Readonly<Record<string, (variables: unknown) => Promise<unknown>>>;

/** What `send` tells its page: a kept write landed, or the server refused it (it is deleted either way). */
export type OutboxReport = {
	sent: (entry: OutboxEntry, answer: unknown) => void;
	refused: (entry: OutboxEntry, error: unknown) => void;
};

/** How a `send` ended: all sent or refused, another tab is sending, or one failed and the rest wait. */
export type OutboxSendResult = "done" | "busy" | "later";

/** The part of the Web Locks API (`navigator.locks`) the outbox uses; tests pass their own. */
export type OutboxLocks = {
	request: <T>(name: string, options: { ifAvailable?: boolean }, callback: (lock: unknown) => Promise<T>) => Promise<T>;
	query: () => Promise<{ held?: ReadonlyArray<{ name?: string }> }>;
};

/** The part of a BroadcastChannel the outbox uses, to tell the other tabs that the entries changed. */
export type OutboxChannel = {
	postMessage: (message: unknown) => void;
	addEventListener: (type: "message", listener: () => void) => void;
};

/** What `createOutbox` stores in, locks with and tells other tabs through: null where the browser has none. */
export type OutboxDeps = {
	idb: IDBFactory | null;
	locks: OutboxLocks | null;
	channel: () => OutboxChannel | null;
};

/** The outbox of one browser profile (`outbox()`), or of a test. */
export type Outbox = {
	/** Keeps a write's input under `kind` for `owner`, holding its lock until `end`. */
	keep: (kind: string, owner: string, variables: unknown) => Promise<KeptWrite>;
	/** `owner`'s entries, oldest first. */
	entries: (owner: string) => Promise<OutboxEntry[]>;
	/** The ids of the entries a write or a sender holds now, in any tab. */
	held: () => Promise<ReadonlySet<string>>;
	/** Deletes an entry nobody holds; false when a write or a sender has it. */
	discard: (id: string) => Promise<boolean>;
	/** Sends `owner`'s entries nobody holds, oldest first, through the sender of their kind. */
	send: (owner: string, senders: OutboxSenders, report: OutboxReport) => Promise<OutboxSendResult>;
	/** Deletes the entries of every user but `owner` (someone else signed in). */
	keepOnlyFor: (owner: string) => Promise<void>;
	/** Deletes every entry (signing out, deleting the account). */
	clear: () => Promise<void>;
	/** Calls `listener` when the entries change, in this tab or another. Returns what stops it. */
	onChange: (listener: () => void) => () => void;
};

const DB_NAME = "app-outbox";
const STORE = "writes";
const CHANNEL = "app-outbox";
const SEND_LOCK = "outbox:send";
const lockOf = (id: string) => `outbox:${id}`;

/** A write that keeps nothing: no IndexedDB here (the server, a browser that refuses it). */
const NOT_KEPT: KeptWrite = { end: async () => undefined };

/** The outbox over `deps`. Every call fails quietly: a write never fails because it could not be kept. */
export function createOutbox(deps: OutboxDeps): Outbox {
	let opened: Promise<IDBDatabase> | null = null;
	const listeners = new Set<() => void>();
	let channel: OutboxChannel | null | undefined;

	const database = (): Promise<IDBDatabase> => {
		const { idb } = deps;
		if (!idb) return Promise.reject(new Error("outbox: no IndexedDB"));
		opened ??= new Promise<IDBDatabase>((resolve, reject) => {
			const request = idb.open(DB_NAME, 1);
			request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
			request.onsuccess = () => {
				const db = request.result;
				// A newer version opened in another tab: let it upgrade, and open again next time.
				db.onversionchange = () => {
					db.close();
					opened = null;
				};
				resolve(db);
			};
			request.onerror = () => reject(request.error);
			// An older tab holds the database open: this one doesn't wait for it (the write runs unkept).
			request.onblocked = () => reject(new Error("outbox: the database is held by another tab"));
		}).catch((error: unknown) => {
			opened = null;
			throw error;
		});
		return opened;
	};

	/** Runs `work` on the store in one transaction and resolves with its request's result once it commits. */
	const inStore = async <T>(
		mode: IDBTransactionMode,
		work: (store: IDBObjectStore) => IDBRequest<T> | undefined,
	): Promise<T | undefined> => {
		const db = await database();
		return new Promise<T | undefined>((resolve, reject) => {
			const transaction = db.transaction(STORE, mode);
			const request = work(transaction.objectStore(STORE));
			transaction.oncomplete = () => resolve(request?.result);
			transaction.onerror = () => reject(transaction.error);
			transaction.onabort = () => reject(transaction.error);
		});
	};

	const all = async (): Promise<OutboxEntry[]> =>
		((await inStore<OutboxEntry[]>("readonly", (store) => store.getAll())) ?? []).sort((a, b) => a.at - b.at);

	const changed = () => {
		for (const listener of listeners) listener();
		try {
			channelOf()?.postMessage("changed");
		} catch {
			// A closed channel: the other tabs read again on their next look.
		}
	};

	const channelOf = () => {
		if (channel === undefined) {
			channel = deps.channel();
			channel?.addEventListener("message", () => {
				for (const listener of listeners) listener();
			});
		}
		return channel;
	};

	const remove = async (id: string) => {
		await inStore("readwrite", (store) => store.delete(id));
		changed();
	};

	/** Holds the lock `name` until the returned release is called; resolves once it is held. */
	const hold = (name: string): Promise<() => void> => {
		const { locks } = deps;
		if (!locks) return Promise.resolve(() => undefined);
		return new Promise((granted) => {
			void locks
				.request(name, {}, () => new Promise<void>((release) => granted(release)))
				.catch(() => granted(() => undefined));
		});
	};

	/** Runs `work` holding `name` if no one else holds it; "held" when someone does. */
	const ifFree = async <T>(name: string, work: () => Promise<T>): Promise<T | "held"> => {
		const { locks } = deps;
		if (!locks) return work();
		return locks.request<T | "held">(name, { ifAvailable: true }, (lock) =>
			lock ? work() : Promise.resolve("held" as const),
		);
	};

	const sendOne = async (
		entry: OutboxEntry,
		sender: (variables: unknown) => Promise<unknown>,
		report: OutboxReport,
	): Promise<"done" | "failed"> => {
		// Ended while this tab waited (its write landed, another tab sent it, the user discarded it).
		const still = await inStore<OutboxEntry>("readonly", (store) => store.get(entry.id));
		if (!still) return "done";
		let answer: unknown;
		try {
			answer = await sender(entry.variables);
		} catch (error) {
			if (failureKind(error) !== "refused") {
				noteOffline(error);
				return "failed";
			}
			await remove(entry.id);
			report.refused(entry, error);
			return "done";
		}
		await remove(entry.id);
		report.sent(entry, answer);
		return "done";
	};

	return {
		keep: async (kind, owner, variables) => {
			if (!deps.idb) return NOT_KEPT;
			const id = newId();
			const release = await hold(lockOf(id));
			try {
				const entry: OutboxEntry = { id, kind, owner, variables, at: Date.now() };
				await inStore("readwrite", (store) => store.put(entry));
				changed();
			} catch {
				// Not kept (storage refused, input that can't be cloned): the write still runs.
				release();
				return NOT_KEPT;
			}
			return {
				end: async () => {
					try {
						await remove(id);
					} catch {
						// Left behind: sent again from a later page, where the server finds the repeat.
					} finally {
						release();
					}
				},
			};
		},
		entries: async (owner) => {
			if (!deps.idb) return [];
			try {
				return (await all()).filter((entry) => entry.owner === owner);
			} catch {
				return [];
			}
		},
		held: async () => {
			const prefix = lockOf("");
			const state = await deps.locks?.query().catch(() => null);
			return new Set(
				(state?.held ?? [])
					.map((lock) => lock.name ?? "")
					.filter((name) => name.startsWith(prefix) && name !== SEND_LOCK)
					.map((name) => name.slice(prefix.length)),
			);
		},
		discard: async (id) => {
			if (!deps.idb) return false;
			const done = await ifFree(lockOf(id), async () => {
				await remove(id);
				return true;
			}).catch(() => false);
			return done === true;
		},
		send: async (owner, senders, report) => {
			if (!deps.idb || !owner) return "done";
			const run = async (): Promise<OutboxSendResult> => {
				const mine = (await all()).filter((entry) => entry.owner === owner);
				for (const entry of mine) {
					const sender = senders[entry.kind];
					// Another product's, or a kind this build no longer sends: left for whoever knows it.
					if (!sender) continue;
					const outcome = await ifFree(lockOf(entry.id), () => sendOne(entry, sender, report));
					// The network or the server is down: the rest wait for the next look.
					if (outcome === "failed") return "later";
				}
				return "done";
			};
			try {
				const result = await ifFree(SEND_LOCK, run);
				return result === "held" ? "busy" : result;
			} catch {
				return "later";
			}
		},
		keepOnlyFor: async (owner) => {
			if (!deps.idb || !owner) return;
			try {
				const others = (await all()).filter((entry) => entry.owner !== owner);
				if (others.length === 0) return;
				await inStore("readwrite", (store) => {
					for (const entry of others) store.delete(entry.id);
					return undefined;
				});
				changed();
			} catch {
				// Storage refused: nothing of theirs is shown or sent either way (`entries` and `send` filter).
			}
		},
		clear: async () => {
			if (!deps.idb) return;
			try {
				await inStore("readwrite", (store) => store.clear());
				changed();
			} catch {
				// Storage refused: there was nothing kept.
			}
		},
		onChange: (listener) => {
			listeners.add(listener);
			channelOf();
			return () => listeners.delete(listener);
		},
	};
}

/** The browser's: IndexedDB, Web Locks and a BroadcastChannel where they exist (none on the server). */
const browserDeps = (): OutboxDeps => ({
	idb: typeof indexedDB === "undefined" ? null : indexedDB,
	locks: typeof navigator !== "undefined" && "locks" in navigator ? (navigator.locks as unknown as OutboxLocks) : null,
	channel: () => (typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL)),
});

let shared: Outbox | null = null;

/** This browser profile's outbox, made on first use. */
export const outbox = (): Outbox => {
	shared ??= createOutbox(browserDeps());
	return shared;
};

/**
 * useCrudMutation's `outbox` for a create of `kind` by `owner` (the signed-in user's id):
 * `outbox: keepCreate("kharcha.expense", userId)`. Only for a create its service finds the repeat of.
 * @public core, but only Kharcha's dialogs keep their creates offline so far (decision 0474).
 */
export const keepCreate =
	(kind: string, owner: string): KeepWrite<unknown> =>
	(variables) =>
		owner ? outbox().keep(kind, owner, variables) : Promise.resolve(NOT_KEPT);

/** Deletes every kept write on this device (signing out, deleting the account: src/lib/pwa/browser.ts). */
export const clearOutbox = (): Promise<void> => outbox().clear();
