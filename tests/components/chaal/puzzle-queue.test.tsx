// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { type FetchBatch, usePuzzleQueue } from "@/features/chaal/puzzles/hooks/use-queue";
import type { ChaalPuzzle, ChaalPuzzleBatch } from "@/features/chaal/puzzles/schema";

/**
 * Training's queue (PLAN Task 80, decision 0269; Part 9 Task 126e): a choice with no more
 * puzzles isn't asked for again and again, and what this visit played isn't offered again
 * by another queue.
 */

const puzzle = (id: string) => ({ id }) as ChaalPuzzle;
const batch = (...ids: string[]): ChaalPuzzleBatch => ({ puzzles: ids.map(puzzle), source: "public", glicko: null });

describe("the puzzle queue", () => {
	it("a next difficulty that has no puzzles is asked for once, not again and again", async () => {
		const fetchBatch = vi.fn<FetchBatch>(async (input) =>
			input.difficulty === "harder" ? batch() : batch("a", "b", "c", "d", "e", "f"),
		);
		const choice = { angle: "mix" as const, streak: true };
		renderHook(() =>
			usePuzzleQueue({
				choice,
				first: batch("a", "b", "c", "d", "e", "f"),
				upcoming: { ...choice, difficulty: "harder" },
				fetchBatch,
			}),
		);
		await waitFor(() => expect(fetchBatch).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(fetchBatch.mock.calls.filter(([input]) => input.difficulty === "harder")).toHaveLength(1);
	});

	it("a puzzle played on this page load isn't offered again by a queue opened later", async () => {
		const fetchBatch = vi.fn<FetchBatch>(async () => batch());
		const choice = { angle: "fork" as const, streak: false };
		const first = batch("p1", "p2", "p3", "p4", "p5", "p6");
		const one = renderHook(() => usePuzzleQueue({ choice, first, fetchBatch }));
		expect(one.result.current.current?.id).toBe("p1");
		act(() => one.result.current.next());
		one.unmount();
		// The same first batch, kept for the visit: it starts after what was played.
		const two = renderHook(() => usePuzzleQueue({ choice, first, fetchBatch }));
		expect(two.result.current.current?.id).toBe("p2");
	});
});
