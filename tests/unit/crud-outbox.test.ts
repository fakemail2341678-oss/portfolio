/**
 * The outbox (src/lib/crud/outbox.ts, decision 0474) over fake-indexeddb, a stand-in for Web Locks
 * shared by "tabs" (a tab that closes frees its locks, as the browser does) and a channel between
 * them: a create is kept while its write runs and deleted when it ends; one left by a page that
 * went away is sent once, by one tab, in order; a refusal deletes it and an unknown failure keeps
 * it; another user's are never sent and are dropped when someone else signs in.
 */
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createOutbox,
	type Outbox,
	type OutboxChannel,
	type OutboxEntry,
	type OutboxLocks,
	type OutboxReport,
} from "@/lib/crud/outbox";
import { AppError } from "@/lib/errors";

/** Exclusive locks for several tabs: `tab()` is one tab's `navigator.locks`, `close` frees what it holds. */
function fakeLocks() {
	const held = new Map<string, string>();
	const waiting = new Map<string, Array<() => void>>();
	let tabs = 0;
	const free = (name: string) => {
		held.delete(name);
		waiting.get(name)?.shift()?.();
	};
	const tab = () => {
		const id = `tab-${++tabs}`;
		const locks: OutboxLocks = {
			request: async (name, options, callback) => {
				if (held.has(name)) {
					if (options.ifAvailable) return callback(null);
					await new Promise<void>((resolve) => waiting.set(name, [...(waiting.get(name) ?? []), resolve]));
				}
				held.set(name, id);
				try {
					return await callback({ name });
				} finally {
					if (held.get(name) === id) free(name);
				}
			},
			query: async () => ({ held: [...held.keys()].map((name) => ({ name })) }),
		};
		const close = () => {
			for (const [name, holder] of held) if (holder === id) free(name);
		};
		return { locks, close };
	};
	return { tab, held };
}

/** A BroadcastChannel between the tabs: a message reaches every other tab's listeners. */
function fakeBus() {
	const members = new Set<{ listeners: Array<() => void> }>();
	return (): OutboxChannel => {
		const me = { listeners: [] as Array<() => void> };
		members.add(me);
		return {
			postMessage: () => {
				for (const member of members) if (member !== me) for (const listener of member.listeners) listener();
			},
			addEventListener: (_type, listener) => me.listeners.push(listener),
		};
	};
}

/** A browser profile: one IndexedDB, one lock manager, one channel, and its tabs. */
function profile() {
	const idb = new IDBFactory();
	const locks = fakeLocks();
	const channel = fakeBus();
	const tab = (): { box: Outbox; close: () => void } => {
		const own = locks.tab();
		return { box: createOutbox({ idb, locks: own.locks, channel }), close: own.close };
	};
	return { tab, locks };
}

const report = () => {
	const sent: Array<[OutboxEntry, unknown]> = [];
	const refused: Array<[OutboxEntry, unknown]> = [];
	const tell: OutboxReport = {
		sent: (entry, answer) => sent.push([entry, answer]),
		refused: (entry, error) => refused.push([entry, error]),
	};
	return { sent, refused, tell };
};

afterEach(() => {
	vi.useRealTimers();
});

describe("a kept write", () => {
	it("is kept while its write runs, held, and deleted when it ends", async () => {
		const { box } = profile().tab();
		const kept = await box.keep("kharcha.expense", "u1", { id: "e1", amountMinor: 45000 });
		const [entry] = await box.entries("u1");
		expect(entry).toMatchObject({ kind: "kharcha.expense", owner: "u1", variables: { id: "e1", amountMinor: 45000 } });
		expect(await box.held()).toEqual(new Set([entry?.id]));
		await kept.end();
		expect(await box.entries("u1")).toEqual([]);
		expect(await box.held()).toEqual(new Set());
	});

	it("is not sent by another tab while its write runs", async () => {
		const browser = profile();
		const writing = browser.tab();
		const other = browser.tab();
		await writing.box.keep("kharcha.expense", "u1", { id: "e1" });
		const send = vi.fn(async () => ({ id: "e1" }));
		expect(await other.box.send("u1", { "kharcha.expense": send }, report().tell)).toBe("done");
		expect(send).not.toHaveBeenCalled();
		expect(await other.box.entries("u1")).toHaveLength(1);
	});

	it("left by a page that went away is sent once, from one tab, oldest first", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		const browser = profile();
		const gone = browser.tab();
		vi.setSystemTime(1_000);
		await gone.box.keep("kharcha.payment", "u1", { id: "p1" });
		vi.setSystemTime(2_000);
		await gone.box.keep("kharcha.expense", "u1", { id: "e1" });
		gone.close();

		const first = browser.tab();
		const second = browser.tab();
		const order: unknown[] = [];
		const answer = (variables: unknown) => {
			order.push(variables);
			return Promise.resolve({ saved: variables });
		};
		const senders = { "kharcha.expense": answer, "kharcha.payment": answer };
		const { sent, tell } = report();
		const results = await Promise.all([first.box.send("u1", senders, tell), second.box.send("u1", senders, tell)]);
		expect(results.sort()).toEqual(["busy", "done"]);
		expect(order).toEqual([{ id: "p1" }, { id: "e1" }]);
		expect(sent.map(([entry, saved]) => [entry.kind, saved])).toEqual([
			["kharcha.payment", { saved: { id: "p1" } }],
			["kharcha.expense", { saved: { id: "e1" } }],
		]);
		expect(await first.box.entries("u1")).toEqual([]);
	});

	it("refused is deleted and reported; an unknown failure keeps it and the rest wait", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		const browser = profile();
		const gone = browser.tab();
		vi.setSystemTime(1_000);
		await gone.box.keep("kharcha.expense", "u1", { id: "refused" });
		vi.setSystemTime(2_000);
		await gone.box.keep("kharcha.expense", "u1", { id: "down" });
		vi.setSystemTime(3_000);
		await gone.box.keep("kharcha.expense", "u1", { id: "after" });
		gone.close();

		const { box } = browser.tab();
		let down = true;
		const send = vi.fn(async (variables: unknown) => {
			const { id } = variables as { id: string };
			if (id === "refused") throw new AppError("BAD_REQUEST", "Kharcha: not a member of the group");
			if (id === "down" && down) throw new TypeError("fetch failed");
			return { id };
		});
		const { sent, refused, tell } = report();
		expect(await box.send("u1", { "kharcha.expense": send }, tell)).toBe("later");
		expect(refused.map(([entry, error]) => [(entry.variables as { id: string }).id, (error as AppError).code])).toEqual(
			[["refused", "BAD_REQUEST"]],
		);
		expect(sent).toEqual([]);
		expect((await box.entries("u1")).map((entry) => (entry.variables as { id: string }).id)).toEqual(["down", "after"]);

		// A lost race wrote nothing (CONFLICT, reason "retry"): unknown, sent again later.
		send.mockImplementationOnce(async () => {
			throw new AppError("CONFLICT", "lost race", { reason: "retry" });
		});
		expect(await box.send("u1", { "kharcha.expense": send }, tell)).toBe("later");
		expect(await box.entries("u1")).toHaveLength(2);
		down = false;
		expect(await box.send("u1", { "kharcha.expense": send }, tell)).toBe("done");
		expect(sent).toHaveLength(2);
		expect(await box.entries("u1")).toEqual([]);
	});

	it("of another user, or of a kind no sender knows, is never sent; someone else signing in drops the other user's", async () => {
		const browser = profile();
		const gone = browser.tab();
		await gone.box.keep("kharcha.expense", "u1", { id: "e1" });
		await gone.box.keep("taskline.task", "u2", { id: "t1" });
		await gone.box.keep("kharcha.expense", "u2", { id: "e2" });
		gone.close();

		const { box } = browser.tab();
		const send = vi.fn(async () => ({}));
		expect(await box.send("u2", { "kharcha.expense": send }, report().tell)).toBe("done");
		expect(send.mock.calls).toEqual([[{ id: "e2" }]]);
		expect((await box.entries("u2")).map((entry) => entry.kind)).toEqual(["taskline.task"]);
		expect(await box.entries("u1")).toHaveLength(1);

		await box.keepOnlyFor("u2");
		expect(await box.entries("u1")).toEqual([]);
		expect(await box.entries("u2")).toHaveLength(1);
		// No one signed in (a session that ended): nobody's is dropped or sent.
		await box.keepOnlyFor("");
		expect(await box.send("", { "taskline.task": send }, report().tell)).toBe("done");
		expect(await box.entries("u2")).toHaveLength(1);
	});
});

describe("discard, clear and changes", () => {
	it("discards only what no write or sender holds, and tells the other tabs", async () => {
		const browser = profile();
		const writing = browser.tab();
		const other = browser.tab();
		const changes = vi.fn();
		other.box.onChange(changes);
		const kept = await writing.box.keep("kharcha.expense", "u1", { id: "e1" });
		expect(changes).toHaveBeenCalledTimes(1);
		const [entry] = await other.box.entries("u1");
		if (!entry) throw new Error("not kept");
		expect(await other.box.discard(entry.id)).toBe(false);
		writing.close();
		expect(await other.box.discard(entry.id)).toBe(true);
		expect(await other.box.entries("u1")).toEqual([]);
		// Its write ending afterwards finds nothing to delete, and fails nothing.
		await kept.end();
	});

	it("clear deletes every user's (signing out)", async () => {
		const { box } = profile().tab();
		await box.keep("kharcha.expense", "u1", { id: "e1" });
		await box.keep("kharcha.expense", "u2", { id: "e2" });
		const changes = vi.fn();
		box.onChange(changes);
		await box.clear();
		expect([...(await box.entries("u1")), ...(await box.entries("u2"))]).toEqual([]);
		expect(changes).toHaveBeenCalled();
	});

	it("does nothing where there is no IndexedDB, and never fails the write", async () => {
		const box = createOutbox({ idb: null, locks: null, channel: () => null });
		const kept = await box.keep("kharcha.expense", "u1", { id: "e1" });
		await expect(kept.end()).resolves.toBeUndefined();
		expect(await box.entries("u1")).toEqual([]);
		expect(await box.send("u1", {}, report().tell)).toBe("done");
		expect(await box.discard("x")).toBe(false);
	});

	it("keeps nothing when the input can't be stored, and the write still runs", async () => {
		const { box } = profile().tab();
		const kept = await box.keep("kharcha.expense", "u1", { id: "e1", run: () => undefined });
		await expect(kept.end()).resolves.toBeUndefined();
		expect(await box.entries("u1")).toEqual([]);
		expect(await box.held()).toEqual(new Set());
	});

	it("without Web Locks, sends what it finds (a repeat is found by the server)", async () => {
		const idb = new IDBFactory();
		const gone = createOutbox({ idb, locks: null, channel: () => null });
		await gone.keep("kharcha.expense", "u1", { id: "e1" });
		const box = createOutbox({ idb, locks: null, channel: () => null });
		const send = vi.fn(async () => ({}));
		expect(await box.send("u1", { "kharcha.expense": send }, report().tell)).toBe("done");
		expect(send).toHaveBeenCalledTimes(1);
		expect(await box.held()).toEqual(new Set());
	});
});
