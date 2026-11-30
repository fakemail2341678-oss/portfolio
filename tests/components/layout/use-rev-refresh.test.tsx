// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useRevRefresh } from "@/hooks/use-rev-refresh";

/**
 * The products' `rev` freshness (decision 0313): Taskline compares the poll with the rev its
 * page was read at, Kharcha's shell with the poll's previous answer. Both reload only on a move up.
 */
describe("useRevRefresh", () => {
	it("against the rev shown: reloads when the poll is past it, not when it is equal or older", () => {
		const refresh = vi.fn();
		const { rerender } = renderHook(({ rev, shown }) => useRevRefresh(rev, refresh, shown), {
			initialProps: { rev: undefined as number | undefined, shown: 4 },
		});
		rerender({ rev: 4, shown: 4 });
		rerender({ rev: 3, shown: 4 });
		expect(refresh).not.toHaveBeenCalled();
		rerender({ rev: 5, shown: 4 });
		expect(refresh).toHaveBeenCalledTimes(1);
		// The reload read the page at 5: the same answer asks for nothing more.
		rerender({ rev: 5, shown: 5 });
		expect(refresh).toHaveBeenCalledTimes(1);
	});

	it("reloads at once when the page was read before the first answer", () => {
		const refresh = vi.fn();
		renderHook(() => useRevRefresh(7, refresh, 6));
		expect(refresh).toHaveBeenCalledTimes(1);
	});

	it("without a rev shown: the first answer is the baseline, a later move reloads", () => {
		const refresh = vi.fn();
		const { rerender } = renderHook(({ rev }) => useRevRefresh(rev, refresh), {
			initialProps: { rev: undefined as number | undefined },
		});
		rerender({ rev: 10 });
		rerender({ rev: 10 });
		expect(refresh).not.toHaveBeenCalled();
		rerender({ rev: 11 });
		expect(refresh).toHaveBeenCalledTimes(1);
	});
});
