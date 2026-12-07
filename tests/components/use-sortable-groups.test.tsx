// @vitest-environment jsdom
import type { DragOverEvent } from "@dnd-kit/dom";
import { OptimisticSortingPlugin } from "@dnd-kit/dom/sortable";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSortableGroups, withoutOptimisticSorting } from "@/hooks/use-sortable-groups";
import type { GroupOrder } from "@/lib/sortable-groups";

/**
 * `useSortableGroups` (decision 0394): the lists' order kept in React while a drag goes on. dnd-kit's
 * `move` and `isSortable` are stood in for, so each event's answer is the test's: the hook's own work
 * is reading the newest order between renders, skipping what isn't a sortable or changes nothing, and
 * handing the last order to the drop.
 */
const dnd = vi.hoisted(() => ({ move: vi.fn() }));
vi.mock("@dnd-kit/helpers", () => ({ move: dnd.move }));
vi.mock("@dnd-kit/react/sortable", () => ({
	isSortable: (source: unknown) => (source as { sortable?: boolean } | null)?.sortable === true,
}));

const event = (sortable: boolean) => ({ operation: { source: { sortable } } }) as unknown as DragOverEvent;
const start: GroupOrder = { todo: ["a", "b"], doing: ["x"] };

describe("useSortableGroups", () => {
	beforeEach(() => dnd.move.mockReset());

	it("keeps no order until a drag starts, and moves nothing before one", () => {
		const { result } = renderHook(() => useSortableGroups());
		expect(result.current.order).toBeNull();
		act(() => result.current.over(event(true)));
		expect(dnd.move).not.toHaveBeenCalled();
		expect(result.current.order).toBeNull();
	});

	it("renders the order a drag over another list leaves", () => {
		const moved: GroupOrder = { todo: ["a"], doing: ["b", "x"] };
		dnd.move.mockReturnValue(moved);
		const { result } = renderHook(() => useSortableGroups());
		act(() => result.current.start(start));
		expect(result.current.order).toEqual(start);
		act(() => result.current.over(event(true)));
		expect(dnd.move).toHaveBeenCalledWith(start, expect.anything());
		expect(result.current.order).toBe(moved);
	});

	it("reads the newest order when events come faster than renders", () => {
		const first: GroupOrder = { todo: ["a"], doing: ["b", "x"] };
		const second: GroupOrder = { todo: ["a"], doing: ["x", "b"] };
		dnd.move.mockReturnValueOnce(first).mockReturnValueOnce(second);
		const { result } = renderHook(() => useSortableGroups());
		act(() => {
			result.current.start(start);
			// Both in one batch: the second event must see the first's order, not the rendered one.
			result.current.over(event(true));
			result.current.over(event(true));
		});
		expect(dnd.move).toHaveBeenNthCalledWith(2, first, expect.anything());
		expect(result.current.order).toBe(second);
	});

	it("ignores a drag of something that isn't a sortable, and an event that changes nothing", () => {
		dnd.move.mockImplementation((order: GroupOrder) => order);
		const { result } = renderHook(() => useSortableGroups());
		act(() => result.current.start(start));
		act(() => result.current.over(event(false)));
		expect(dnd.move).not.toHaveBeenCalled();
		act(() => result.current.over(event(true)));
		expect(dnd.move).toHaveBeenCalledTimes(1);
		expect(result.current.order).toBe(start);
	});

	it("hands the drop the last order and clears it", () => {
		const moved: GroupOrder = { todo: ["b", "a"], doing: ["x"] };
		dnd.move.mockReturnValue(moved);
		const { result } = renderHook(() => useSortableGroups());
		act(() => result.current.start(start));
		act(() => result.current.over(event(true)));
		let dropped: GroupOrder | null = null;
		act(() => {
			dropped = result.current.end();
		});
		expect(dropped).toBe(moved);
		expect(result.current.order).toBeNull();
		let again: GroupOrder | null = start;
		act(() => {
			again = result.current.end();
		});
		expect(again).toBeNull();
	});
});

describe("withoutOptimisticSorting", () => {
	it("keeps dnd-kit's defaults but its optimistic sorting", () => {
		const other = class Other {};
		expect(withoutOptimisticSorting([other, OptimisticSortingPlugin, other])).toEqual([other, other]);
	});
});
