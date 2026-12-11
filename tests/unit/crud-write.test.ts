import { onlineManager, QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { crudCollection, deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import {
	chainVersion,
	failureKind,
	inOrder,
	newId,
	noteOffline,
	openChange,
	previousAnswer,
	type RetryPolicy,
	sendWithRetry,
} from "@/lib/crud/write";
import { createdIds, markKey, markOf, markWrite, writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";

/**
 * The write engine's core (src/lib/crud/write.ts, decision 0304): how a failure is read,
 * the order of writes on a row, versions chained through it, tries after an unknown
 * failure, the change that stays open until the server answers, and the rows' marks.
 */

const NOW: RetryPolicy = { attempts: 4, baseWait: 0, maxWait: 0 };
const refused = () => new AppError("CONFLICT", "taken");
const unknown = () => new TypeError("Failed to fetch");

afterEach(() => {
	onlineManager.setOnline(true);
	writeMarks.setState(() => []);
});

describe("failureKind", () => {
	it("reads an AppError under 500 as refused, and everything else as unknown", () => {
		expect(failureKind(refused())).toBe("refused");
		expect(failureKind(new AppError("FORBIDDEN", "no"))).toBe("refused");
		expect(failureKind(new AppError("VALIDATION", "bad"))).toBe("refused");
		expect(failureKind(new AppError("INTERNAL", "boom"))).toBe("unknown");
		expect(failureKind(new AppError("TIMEOUT", "slow"))).toBe("unknown");
		expect(failureKind(unknown())).toBe("unknown");
	});

	it("reads a lost race inside the database (reason retry) as unknown: nothing was written", () => {
		expect(failureKind(new AppError("CONFLICT", "lost", { reason: "retry" }))).toBe("unknown");
		expect(failureKind(new AppError("CONFLICT", "stale", { reason: "stale" }))).toBe("refused");
	});

	it("reads a rate limit as refused: its window (a minute to a day) outlasts the retries", () => {
		// Kharcha's once-a-day reminder says why at once; seven seconds of tries would not land (0357).
		expect(failureKind(new AppError("RATE_LIMITED", "slow down"))).toBe("refused");
	});
});

describe("newId", () => {
	it("makes UUIDv7s, in the order they were made", () => {
		const ids = Array.from({ length: 50 }, () => newId());
		for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		expect([...ids].sort()).toEqual(ids);
		expect(new Set(ids).size).toBe(ids.length);
	});
});

describe("inOrder", () => {
	const gate = () => {
		let open = () => {};
		const opened = new Promise<void>((resolve) => {
			open = resolve;
		});
		return { open, opened };
	};

	it("runs one write at a time per row, in the order they were queued", async () => {
		const order: string[] = [];
		const first = gate();
		const a = inOrder(["r/1"], async () => {
			await first.opened;
			order.push("a");
			return "a";
		});
		const b = inOrder(["r/1"], async () => {
			order.push("b");
			return "b";
		});
		// Another row doesn't wait.
		await inOrder(["r/2"], async () => order.push("other"));
		expect(order).toEqual(["other"]);
		first.open();
		await expect(Promise.all([a, b])).resolves.toEqual(["a", "b"]);
		expect(order).toEqual(["other", "a", "b"]);
	});

	it("makes a write over several rows wait for each of them, and a failure doesn't stop the queue", async () => {
		const order: string[] = [];
		const one = inOrder(["r/1"], async () => {
			order.push("one");
			throw refused();
		});
		const two = inOrder(["r/2"], async () => order.push("two"));
		const bulk = inOrder(["r/1", "r/2"], async () => order.push("bulk"));
		await expect(one).rejects.toBeInstanceOf(AppError);
		await Promise.all([two, bulk]);
		expect(order).toEqual(["one", "two", "bulk"]);
	});

	it("gives a queued write the answer of the one before it, and forgets it when the row is free", async () => {
		const first = gate();
		const a = inOrder(["r/1"], async () => {
			await first.opened;
			return { id: "1", updatedAt: "2026-11-17T10:00:01.000Z" };
		});
		let seen: unknown;
		const b = inOrder(["r/1"], async () => {
			seen = previousAnswer("r/1");
			return { id: "1", updatedAt: "2026-11-17T10:00:02.000Z" };
		});
		first.open();
		await Promise.all([a, b]);
		expect(seen).toEqual({ id: "1", updatedAt: "2026-11-17T10:00:01.000Z" });
		await Promise.resolve();
		await Promise.resolve();
		expect(previousAnswer("r/1")).toBeUndefined();
	});

	it("keeps the row's version through a write that answers without one (decision 0305)", async () => {
		const first = gate();
		// A versioned edit, then a last-write-wins change that answers with no version.
		const edit = inOrder(["r/1"], async () => {
			await first.opened;
			return { id: "1", version: 4, title: "B" };
		});
		const move = inOrder(["r/1"], async () => ({ id: "1", statusId: "done" }));
		let seen: unknown;
		const next = inOrder(["r/1"], async () => {
			seen = previousAnswer("r/1");
			return { id: "1", version: 5 };
		});
		first.open();
		await Promise.all([edit, move, next]);
		expect(seen).toEqual({ id: "1", statusId: "done", version: 4 });
		expect(chainVersion({ id: "1", version: 3, title: "C" }, seen)).toEqual({ id: "1", version: 4, title: "C" });
	});
});

describe("chainVersion", () => {
	it("sends the version the write before returned, for both kinds of version", () => {
		expect(
			chainVersion(
				{ id: "1", title: "B", updatedAt: "2026-11-17T10:00:00.000Z" },
				{ id: "1", updatedAt: "2026-11-17T10:00:05.000Z" },
			),
		).toEqual({ id: "1", title: "B", updatedAt: "2026-11-17T10:00:05.000Z" });
		expect(chainVersion({ id: 7, version: 3 }, { id: 7, version: 4 })).toEqual({ id: 7, version: 4 });
	});

	it("never moves a version back, and leaves another row's or a write with no version alone", () => {
		const edit = { id: "1", updatedAt: "2026-11-17T10:00:09.000Z" };
		expect(chainVersion(edit, { id: "1", updatedAt: "2026-11-17T10:00:05.000Z" })).toBe(edit);
		expect(chainVersion({ id: "1", version: 2 }, { id: "2", version: 9 })).toEqual({ id: "1", version: 2 });
		const ids = ["1", "2"];
		expect(chainVersion(ids, { id: "1", version: 9 })).toBe(ids);
		expect(chainVersion({ id: "1", version: 2 }, undefined)).toEqual({ id: "1", version: 2 });
	});
});

describe("sendWithRetry", () => {
	it("tries again after an unknown failure, until it lands", async () => {
		let calls = 0;
		const result = await sendWithRetry(async () => {
			calls++;
			if (calls < 3) throw unknown();
			return "saved";
		}, NOW);
		expect(result).toBe("saved");
		expect(calls).toBe(3);
	});

	it("stops at once on a refusal", async () => {
		let calls = 0;
		const error = await sendWithRetry(async () => {
			calls++;
			throw refused();
		}, NOW).catch((caught: unknown) => caught);
		expect(error).toBeInstanceOf(AppError);
		expect(calls).toBe(1);
	});

	it("stops on a refusal that follows unknown failures", async () => {
		let calls = 0;
		const error = await sendWithRetry(async () => {
			calls++;
			throw calls === 1 ? unknown() : refused();
		}, NOW).catch((caught: unknown) => caught);
		expect(error).toBeInstanceOf(AppError);
		expect(calls).toBe(2);
	});

	it("rejects with the last unknown failure after the last try", async () => {
		let calls = 0;
		const error = await sendWithRetry(async () => {
			calls++;
			throw unknown();
		}, NOW).catch((caught: unknown) => caught);
		expect(error).toBeInstanceOf(TypeError);
		expect(calls).toBe(NOW.attempts);
	});

	it("waits while offline: no try is sent until the network is back", async () => {
		onlineManager.setOnline(false);
		let calls = 0;
		const sent = sendWithRetry(async () => {
			calls++;
			return "saved";
		}, NOW);
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(calls).toBe(0);
		onlineManager.setOnline(true);
		await expect(sent).resolves.toBe("saved");
		expect(calls).toBe(1);
	});

	it("a page opened offline: a try that fails with no answer while the browser says offline waits for the network", async () => {
		vi.stubGlobal("navigator", { onLine: false });
		try {
			// Query starts online; the first try finds out.
			let calls = 0;
			const sent = sendWithRetry(async () => {
				calls++;
				if (calls === 1) throw unknown();
				return "saved";
			}, NOW);
			await vi.waitFor(() => expect(onlineManager.isOnline()).toBe(false));
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(calls).toBe(1);
			onlineManager.setOnline(true);
			await expect(sent).resolves.toBe("saved");
			expect(calls).toBe(2);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("trusts neither signal alone: a server's answer, or a failure while the browser says online, leaves it online", () => {
		noteOffline(unknown());
		expect(onlineManager.isOnline()).toBe(true);
		vi.stubGlobal("navigator", { onLine: false });
		try {
			noteOffline(new AppError("INTERNAL", "boom"));
			expect(onlineManager.isOnline()).toBe(true);
			noteOffline(unknown());
			expect(onlineManager.isOnline()).toBe(false);
		} finally {
			vi.unstubAllGlobals();
		}
	});
});

type Item = { id: string; title: string };
const page = (items: Item[]) => ({ items, page: 1, pageCount: 1, pageSize: 20, total: items.length });

const setup = async () => {
	const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } } });
	queryClient.setQueryData(["items", "list", 1], page([{ id: "a", title: "A" }]));
	const db = createDbClient(queryClient);
	const collection = db.collection(crudCollection<Item>("items", ["items", "list"]));
	await collection.preload();
	return { queryClient, db, collection };
};

describe("openChange", () => {
	it("shows the change at once and names the rows it changed and created", async () => {
		const { db, collection } = await setup();
		const change = openChange(db, () => {
			updateRows(collection, ["a"], (row) => {
				row.title = "A2";
			});
			insertRows(collection, [{ id: "b", title: "B" }]);
		});
		expect(collection.get("a")?.title).toBe("A2");
		expect(collection.get("b")?.title).toBe("B");
		expect(change.rows).toEqual([markKey(collection.id, "a"), markKey(collection.id, "b")]);
		expect(change.created).toEqual([markKey(collection.id, "b")]);
		change.undo();
		expect(collection.get("a")?.title).toBe("A");
		expect(collection.has("b")).toBe(false);
		expect(change.undone).toBe(true);
	});

	it("keeps the server's rows when it ends with keep", async () => {
		const { queryClient, db, collection } = await setup();
		const change = openChange(db, () => deleteRows(collection, ["a"]));
		expect(collection.has("a")).toBe(false);
		queryClient.setQueryData(["items", "list", 1], page([]));
		change.keep();
		await Promise.resolve();
		expect(collection.has("a")).toBe(false);
		expect(change.undone).toBe(false);
	});

	it("undoing one change undoes the later open changes on the same row (they were built on it)", async () => {
		const { db, collection } = await setup();
		const first = openChange(db, () =>
			updateRows(collection, ["a"], (row) => {
				row.title = "first";
			}),
		);
		const second = openChange(db, () =>
			updateRows(collection, ["a"], (row) => {
				row.title = "second";
			}),
		);
		expect(collection.get("a")?.title).toBe("second");
		first.undo();
		expect(second.undone).toBe(true);
		expect(collection.get("a")?.title).toBe("A");
	});

	it("changes nothing for a row no cached page holds", async () => {
		const { db, collection } = await setup();
		const change = openChange(db, () => deleteRows(collection, ["zz"]));
		expect(change.rows).toEqual([]);
	});
});

describe("write marks", () => {
	it("marks a row saving, then failed with its choices, and clears it when done", () => {
		const mark = markWrite(["c/1"], []);
		expect(markOf(writeMarks.state, "c/1")).toEqual({ state: "saving", created: false });
		const retry = () => {};
		const discard = () => {};
		mark.failed(retry, discard);
		expect(markOf(writeMarks.state, "c/1")).toEqual({ state: "failed", created: false, retry, discard });
		mark.saving();
		expect(markOf(writeMarks.state, "c/1")?.state).toBe("saving");
		mark.done();
		expect(markOf(writeMarks.state, "c/1")).toBeUndefined();
	});

	it("lists the rows being created, newest first, per collection", () => {
		markWrite(["c/1"], ["c/1"]);
		markWrite(["d/9"], ["d/9"]);
		markWrite(["c/2", "c/3"], ["c/2"]);
		expect(createdIds(writeMarks.state, "c")).toEqual(["2", "1"]);
		expect(markOf(writeMarks.state, "c/2")?.created).toBe(true);
		expect(markOf(writeMarks.state, "c/3")?.created).toBe(false);
	});
});
