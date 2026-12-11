/**
 * useOutbox (src/components/crud/use-outbox.ts, decision 0474) over fake-indexeddb in jsdom (no
 * Web Locks there, so nothing is held): what a page shows of its user's kept writes, when it sends
 * them (when it opens online, when the network comes back) and that another user's are dropped.
 */
import "fake-indexeddb/auto";
import { onlineManager } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useOutbox } from "@/components/crud/use-outbox";
import { clearOutbox, outbox } from "@/lib/crud/outbox";
import { clearSavedData, keepSavedFor } from "@/lib/pwa/browser";

const report = () => ({ sent: vi.fn(), refused: vi.fn() });

afterEach(async () => {
	onlineManager.setOnline(true);
	await clearOutbox();
});

describe("useOutbox", () => {
	it("shows the kept writes while offline and sends them when the network is back", async () => {
		onlineManager.setOnline(false);
		// Left by a page that went away before its write ended.
		await outbox().keep("kharcha.expense", "u1", { id: "e1", title: "Lunch" });
		const send = vi.fn(async (variables: unknown) => ({ saved: variables }));
		const tell = report();
		const { result } = renderHook(() => useOutbox("u1", { "kharcha.expense": send }, tell));
		await waitFor(() => expect(result.current.kept).toHaveLength(1));
		expect(result.current.online).toBe(false);
		expect(result.current.kept[0]).toMatchObject({
			kind: "kharcha.expense",
			held: false,
			variables: { title: "Lunch" },
		});
		expect(send).not.toHaveBeenCalled();

		act(() => onlineManager.setOnline(true));
		await waitFor(() => expect(result.current.kept).toEqual([]));
		expect(send).toHaveBeenCalledWith({ id: "e1", title: "Lunch" });
		expect(tell.sent).toHaveBeenCalledWith(expect.objectContaining({ kind: "kharcha.expense" }), {
			saved: { id: "e1", title: "Lunch" },
		});
	});

	it("sends what it finds when the page opens online, and drops another user's", async () => {
		await outbox().keep("kharcha.expense", "u1", { id: "mine" });
		await outbox().keep("kharcha.expense", "u2", { id: "theirs" });
		const send = vi.fn(async () => ({}));
		const { result } = renderHook(() => useOutbox("u1", { "kharcha.expense": send }, report()));
		await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
		expect(send).toHaveBeenCalledWith({ id: "mine" });
		await waitFor(async () => expect(await outbox().entries("u2")).toEqual([]));
		expect(result.current.kept).toEqual([]);
	});

	it("a session that ended keeps its person's for their next sign-in; signing out deletes them", async () => {
		await outbox().keep("kharcha.expense", "u1", { id: "e1" });
		await keepSavedFor("u1");
		await keepSavedFor("");
		expect(await outbox().entries("u1")).toHaveLength(1);
		await clearSavedData();
		expect(await outbox().entries("u1")).toEqual([]);
	});

	it("discards a kept write nobody is sending", async () => {
		onlineManager.setOnline(false);
		await outbox().keep("kharcha.payment", "u1", { id: "p1" });
		const { result } = renderHook(() => useOutbox("u1", { "kharcha.payment": vi.fn() }, report()));
		await waitFor(() => expect(result.current.kept).toHaveLength(1));
		const [entry] = result.current.kept;
		await act(async () => {
			expect(await result.current.discard(entry?.id ?? "")).toBe(true);
		});
		await waitFor(() => expect(result.current.kept).toEqual([]));
	});
});
