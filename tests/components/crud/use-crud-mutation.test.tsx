// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UNDO_MS } from "@/components/crud/undo-toast";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { crudCollection, deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import type { RetryPolicy } from "@/lib/crud/write";
import { WriteDiscarded, WriteDropped } from "@/lib/crud/write-endings";
import { createdIds, markKey, markOf, writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";

/**
 * The write hook over the engine (src/components/crud/use-crud-mutation.ts, decision 0304):
 * each failure kind, the retry, the failed mark with Retry and Discard, the queue per row
 * with chained versions, a refused write dropping the one queued on it, and Undo.
 */

type Toast = { kind: "default" | "error" | "success"; message: string; options: Record<string, unknown> | undefined };
const toasts = vi.hoisted(() => ({ list: [] as Toast[] }));
vi.mock("sonner", () => {
	const record = (kind: Toast["kind"]) => (message: string, options?: Record<string, unknown>) => {
		toasts.list.push({ kind, message, options });
		return toasts.list.length;
	};
	return {
		toast: Object.assign(record("default"), { error: record("error"), success: record("success"), dismiss: () => {} }),
	};
});

/** Clicks a toast's button: `action` (Retry, Undo) or `cancel` (Discard). */
const click = (toast: Toast | undefined, button: "action" | "cancel") => {
	const target = toast?.options?.[button] as { onClick: () => void } | undefined;
	if (!target) throw new TypeError(`The toast has no ${button}`);
	return act(() => target.onClick());
};

/** A server answer held until `open()`. */
const gate = () => {
	let open = () => {};
	const opened = new Promise<void>((resolve) => {
		open = resolve;
	});
	return { open, opened };
};

/** Starts a write and keeps its promise (handled, so a rejection the test expects isn't "unhandled"). */
const start = (run: () => Promise<unknown>) => {
	let done: Promise<unknown> = Promise.resolve();
	act(() => {
		done = run();
		done.catch(() => undefined);
	});
	return done;
};

/** Lets promise callbacks run (fake timers stop testing-library's waitFor). */
const flush = () =>
	act(async () => {
		for (let turn = 0; turn < 20; turn++) await Promise.resolve();
	});

const NOW: RetryPolicy = { attempts: 3, baseWait: 0, maxWait: 0 };
const V0 = "2026-11-17T10:00:00.000Z";
const version = (second: number) => `2026-11-17T10:00:${String(second).padStart(2, "0")}.000Z`;

type Item = { id: string; title: string; updatedAt: string };
const page = (items: Item[]) => ({ items, page: 1, pageCount: 1, pageSize: 20, total: items.length });

beforeEach(() => {
	toasts.list = [];
});
afterEach(() => {
	writeMarks.setState(() => []);
	vi.useRealTimers();
});

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData(["items", "list", 1], page([{ id: "a", title: "A", updatedAt: V0 }]));
	const db = createDbClient(queryClient);
	const collection = db.collection(crudCollection<Item>("items", ["items", "list"]));
	await collection.preload();
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>{children}</DbProvider>
		</QueryClientProvider>
	);
	/** What the server's refetch would bring: the row as saved. */
	const serverHas = (item: Item) => queryClient.setQueryData(["items", "list", 1], page([item]));
	const mark = () => markOf(writeMarks.state, markKey(collection.id, "a"));
	const rename = (edit: Item) =>
		updateRows(collection, [edit.id], (row) => {
			row.title = edit.title;
		});
	/** The hook over `server`, renaming row "a" optimistically. */
	const renamer = (server: (edit: Item) => Promise<Item>) =>
		renderHook(() => useCrudMutation({ mutationFn: server }, { invalidate: [], optimistic: rename, retry: NOW }), {
			wrapper,
		}).result;
	return { queryClient, collection, wrapper, serverHas, mark, rename, renamer };
};

const offline = () => new TypeError("Failed to fetch");

describe("useCrudMutation", () => {
	it("shows the change at once, marked saving, and keeps the server's row when it lands", async () => {
		const { collection, serverHas, mark, renamer } = await setup();
		const answer = gate();
		const result = renamer(async (edit) => {
			await answer.opened;
			const saved = { ...edit, updatedAt: version(1) };
			serverHas(saved);
			return saved;
		});
		const done = start(() => result.current.mutateAsync({ id: "a", title: "A2", updatedAt: V0 }));
		await waitFor(() => expect(collection.get("a")?.title).toBe("A2"));
		expect(mark()?.state).toBe("saving");
		answer.open();
		await act(() => done);
		expect(collection.get("a")).toMatchObject({ id: "a", title: "A2", updatedAt: version(1) });
		expect(mark()).toBeUndefined();
		expect(toasts.list).toEqual([]);
	});

	it("outbox: keeps a shown write's input while it runs and ends the copy however it ends; a waiting write keeps none", async () => {
		const { wrapper, rename } = await setup();
		const ended: string[] = [];
		const keep = vi.fn(async (edit: Item) => ({ end: async () => void ended.push(edit.title) }));
		const answer = gate();
		const server = vi.fn(async (edit: Item): Promise<Item> => {
			await answer.opened;
			if (edit.title === "refused") throw new AppError("FORBIDDEN", "no");
			return { ...edit, updatedAt: version(1) };
		});
		const { result } = renderHook(
			() => useCrudMutation({ mutationFn: server }, { invalidate: [], optimistic: rename, retry: NOW, outbox: keep }),
			{ wrapper },
		);
		const landed = start(() => result.current.mutateAsync({ id: "a", title: "B", updatedAt: V0 }));
		await waitFor(() => expect(keep).toHaveBeenCalledWith({ id: "a", title: "B", updatedAt: V0 }));
		await flush();
		// Kept until the server has answered: a page that goes away now leaves it to be sent later.
		expect(ended).toEqual([]);
		answer.open();
		await act(() => landed);
		await waitFor(() => expect(ended).toEqual(["B"]));
		const refused = start(() => result.current.mutateAsync({ id: "a", title: "refused", updatedAt: version(1) }));
		await expect(refused).rejects.toBeInstanceOf(AppError);
		await waitFor(() => expect(ended).toEqual(["B", "refused"]));

		// Nothing on screen: not known to be safe to send again, so not kept.
		const waiting = renderHook(
			() => useCrudMutation({ mutationFn: server }, { invalidate: [], retry: NOW, outbox: keep }),
			{ wrapper },
		);
		await act(() => waiting.result.current.mutateAsync({ id: "a", title: "C", updatedAt: version(1) }));
		expect(keep).toHaveBeenCalledTimes(2);
	});

	it("refused: puts the row back at once and says why", async () => {
		const { collection, mark, renamer } = await setup();
		const server = vi.fn(async (_edit: Item): Promise<Item> => {
			throw new AppError("FORBIDDEN", "no");
		});
		const result = renamer(server);
		await expect(
			start(() => result.current.mutateAsync({ id: "a", title: "A2", updatedAt: V0 })),
		).rejects.toBeInstanceOf(AppError);
		expect(server).toHaveBeenCalledTimes(1);
		expect(collection.get("a")?.title).toBe("A");
		expect(mark()).toBeUndefined();
		await waitFor(() => expect(toasts.list.map((toast) => toast.kind)).toEqual(["error"]));
	});

	it("unknown: keeps the change and tries again until it lands", async () => {
		const { renamer } = await setup();
		let calls = 0;
		const server = vi.fn(async (edit: Item) => {
			calls++;
			if (calls < 3) throw offline();
			return { ...edit, updatedAt: version(1) };
		});
		const result = renamer(server);
		await act(() => start(() => result.current.mutateAsync({ id: "a", title: "A2", updatedAt: V0 })));
		expect(server).toHaveBeenCalledTimes(3);
		expect(toasts.list).toEqual([]);
	});

	it("after the last try: marks the row failed, keeps the change, and Retry sends it again", async () => {
		const { collection, mark, renamer } = await setup();
		let up = false;
		const server = vi.fn(async (edit: Item) => {
			if (!up) throw offline();
			return { ...edit, updatedAt: version(1) };
		});
		const result = renamer(server);
		const done = start(() => result.current.mutateAsync({ id: "a", title: "A2", updatedAt: V0 }));
		await waitFor(() => expect(mark()?.state).toBe("failed"));
		expect(server).toHaveBeenCalledTimes(NOW.attempts);
		expect(collection.get("a")?.title).toBe("A2");
		const [failed] = toasts.list;
		expect(failed?.kind).toBe("error");
		up = true;
		await click(failed, "action");
		await act(() => done);
		expect(server).toHaveBeenCalledTimes(NOW.attempts + 1);
		expect(mark()).toBeUndefined();
	});

	it("after the last try, Discard puts the row back and says nothing more", async () => {
		const { collection, mark, renamer } = await setup();
		const result = renamer(async () => {
			throw offline();
		});
		const done = start(() => result.current.mutateAsync({ id: "a", title: "A2", updatedAt: V0 }));
		await waitFor(() => expect(mark()?.state).toBe("failed"));
		// The row offers the same choice as the toast.
		expect(mark()?.discard).toBeTypeOf("function");
		await click(toasts.list[0], "cancel");
		await expect(done).rejects.toBeInstanceOf(WriteDiscarded);
		expect(collection.get("a")?.title).toBe("A");
		expect(toasts.list).toHaveLength(1);
	});

	it("queues fast edits of one row, each sending the version the one before it returned", async () => {
		const { collection, renamer } = await setup();
		const answer = gate();
		const seen: string[] = [];
		const server = vi.fn(async (edit: Item) => {
			seen.push(edit.updatedAt);
			if (seen.length === 1) await answer.opened;
			return { ...edit, updatedAt: version(seen.length) };
		});
		const result = renamer(server);
		const first = start(() => result.current.mutateAsync({ id: "a", title: "B", updatedAt: V0 }));
		const second = start(() => result.current.mutateAsync({ id: "a", title: "C", updatedAt: V0 }));
		await waitFor(() => expect(collection.get("a")?.title).toBe("C"));
		// The second waits for the first.
		expect(server).toHaveBeenCalledTimes(1);
		answer.open();
		await act(() => Promise.all([first, second]));
		expect(seen).toEqual([V0, version(1)]);
	});

	it("holds the row until the lists are read again: an edit made meanwhile sends the newer version", async () => {
		const { queryClient, wrapper, rename } = await setup();
		// A page's query: read at once, then its refetch is held, so the first edit's refresh stays out.
		const reread = gate();
		const reads = vi.fn(async () => {
			if (reads.mock.calls.length > 1) await reread.opened;
			return reads.mock.calls.length;
		});
		const stop = new QueryObserver(queryClient, { queryKey: ["page"], queryFn: reads }).subscribe(() => {});
		await waitFor(() => expect(reads).toHaveBeenCalledTimes(1));
		const seen: string[] = [];
		const server = vi.fn(async (edit: Item) => {
			seen.push(edit.updatedAt);
			return { ...edit, updatedAt: version(seen.length) };
		});
		const { result } = renderHook(
			() => useCrudMutation({ mutationFn: server }, { invalidate: [["page"]], optimistic: rename, retry: NOW }),
			{ wrapper },
		);
		const first = start(() => result.current.mutateAsync({ id: "a", title: "B", updatedAt: V0 }));
		// The first landed and its lists are being read again (the held refetch).
		await waitFor(() => expect(reads).toHaveBeenCalledTimes(2));
		const second = start(() => result.current.mutateAsync({ id: "a", title: "C", updatedAt: V0 }));
		await flush();
		expect(server).toHaveBeenCalledTimes(1);
		reread.open();
		await act(() => Promise.all([first, second]));
		expect(seen).toEqual([V0, version(1)]);
		stop();
	});

	it("a refused edit drops the edit queued on top of it, which is never sent", async () => {
		const { collection, renamer } = await setup();
		const answer = gate();
		const server = vi.fn(async (_edit: Item): Promise<Item> => {
			await answer.opened;
			throw new AppError("CONFLICT", "stale", { reason: "stale" });
		});
		const result = renamer(server);
		const first = start(() => result.current.mutateAsync({ id: "a", title: "B", updatedAt: V0 }));
		const second = start(() => result.current.mutateAsync({ id: "a", title: "C", updatedAt: V0 }));
		await waitFor(() => expect(collection.get("a")?.title).toBe("C"));
		answer.open();
		await expect(first).rejects.toBeInstanceOf(AppError);
		await expect(second).rejects.toBeInstanceOf(WriteDropped);
		expect(server).toHaveBeenCalledTimes(1);
		expect(collection.get("a")?.title).toBe("A");
		// One toast: the stale notice for the first.
		await waitFor(() => expect(toasts.list).toHaveLength(1));
	});

	it("a write with no change waits for the server and isn't tried again", async () => {
		const { wrapper } = await setup();
		const server = vi.fn(async (_edit: Item): Promise<Item> => {
			throw offline();
		});
		const { result } = renderHook(() => useCrudMutation({ mutationFn: server }, { invalidate: [], retry: NOW }), {
			wrapper,
		});
		await expect(
			start(() => result.current.mutateAsync({ id: "a", title: "B", updatedAt: V0 })),
		).rejects.toBeInstanceOf(TypeError);
		expect(server).toHaveBeenCalledTimes(1);
		await waitFor(() => expect(toasts.list.map((toast) => toast.kind)).toEqual(["error"]));
	});

	it("a waiting write's refusal goes to onFailure, not a toast, and its options' onSuccess runs once it lands", async () => {
		// The impersonation banner's and the contact example's shape: no change on
		// screen, a refusal shown where the user is, and what success does in the options.
		const { wrapper } = await setup();
		const refused = new AppError("FORBIDDEN", "Not yours");
		const onFailure = vi.fn();
		const onSuccess = vi.fn();
		let answer: "refuse" | "ok" = "refuse";
		const server = vi.fn(async (_input: { id: string }) => {
			if (answer === "refuse") throw refused;
			return { ok: true };
		});
		const { result } = renderHook(
			() => useCrudMutation({ mutationFn: server, onSuccess }, { invalidate: [], onFailure, retry: NOW }),
			{ wrapper },
		);
		await expect(start(() => result.current.mutateAsync({ id: "a" }))).rejects.toBe(refused);
		await waitFor(() => expect(onFailure).toHaveBeenCalledWith(refused, { id: "a" }));
		expect(toasts.list).toEqual([]);
		expect(onSuccess).not.toHaveBeenCalled();
		answer = "ok";
		await act(() => result.current.mutateAsync({ id: "a" }));
		expect(onSuccess).toHaveBeenCalledOnce();
		expect(server).toHaveBeenCalledTimes(2);
	});

	it("puts a created row in the list, marked as being created, until it lands", async () => {
		const { collection, wrapper } = await setup();
		const answer = gate();
		const { result } = renderHook(
			() =>
				useCrudMutation(
					{
						mutationFn: async (item: Item) => {
							await answer.opened;
							return item;
						},
					},
					{ invalidate: [], optimistic: (item) => insertRows(collection, [item]), retry: NOW },
				),
			{ wrapper },
		);
		const done = start(() => result.current.mutateAsync({ id: "n", title: "New", updatedAt: V0 }));
		await waitFor(() => expect(collection.get("n")?.title).toBe("New"));
		expect(createdIds(writeMarks.state, collection.id)).toEqual(["n"]);
		answer.open();
		await act(() => done);
		expect(createdIds(writeMarks.state, collection.id)).toEqual([]);
	});

	describe("undo", () => {
		const removing = async () => {
			const context = await setup();
			vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
			const server = vi.fn(async (ids: string[]) => ({ deleted: ids.length }));
			const { result } = renderHook(
				() =>
					useCrudMutation(
						{ mutationFn: server },
						{
							invalidate: [],
							optimistic: (ids) => deleteRows(context.collection, ids),
							undo: (ids) => `${ids.length} deleted.`,
							retry: NOW,
						},
					),
				{ wrapper: context.wrapper },
			);
			const done = start(() => result.current.mutateAsync(["a"]));
			await flush();
			expect(context.collection.has("a")).toBe(false);
			return { ...context, server, done };
		};

		it("Undo puts the row back and the delete is never sent", async () => {
			const { collection, server, done } = await removing();
			const [undo] = toasts.list;
			expect(undo).toMatchObject({ kind: "default", message: "1 deleted." });
			await click(undo, "action");
			await expect(done).rejects.toBeInstanceOf(WriteDiscarded);
			expect(server).not.toHaveBeenCalled();
			expect(collection.get("a")?.title).toBe("A");
		});

		it("the delete is sent when the window ends", async () => {
			const { server, done } = await removing();
			await act(() => vi.advanceTimersByTimeAsync(UNDO_MS));
			await act(() => done);
			expect(server).toHaveBeenCalledTimes(1);
			expect(server.mock.calls[0]?.[0]).toEqual(["a"]);
		});
	});
});
