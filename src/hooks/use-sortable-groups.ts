import type { DragOverEvent } from "@dnd-kit/dom";
import { OptimisticSortingPlugin } from "@dnd-kit/dom/sortable";
import { move } from "@dnd-kit/helpers";
import { isSortable } from "@dnd-kit/react/sortable";
import { useRef, useState } from "react";
import type { GroupOrder } from "@/lib/sortable-groups";

/**
 * `useSortable`'s `plugins` beside `useSortableGroups`: dnd-kit's defaults without its
 * optimistic sorting, which moves the dragged DOM node into the list it is over. React
 * would later remove the node from the list it rendered it in, and throw (decision 0394).
 */
export const withoutOptimisticSorting = <T>(defaults: ReadonlyArray<T>): T[] =>
	defaults.filter((plugin) => plugin !== OptimisticSortingPlugin);

/**
 * Several sortable lists in one `DragDropProvider`, reordered in React while a drag goes
 * on (dnd-kit's guide for multiple lists, decision 0394): `start` with the lists' order
 * (`groupOrder`) in `onDragStart`, `over` in `onDragOver`, and `end` in `onDragEnd`,
 * which returns the order the drop left (null if none). Render each list through
 * `arrangeGroup(order, …)`, and give every sortable `withoutOptimisticSorting`.
 */
export function useSortableGroups() {
	// The order the next drag event reads (events come faster than renders); the state renders it.
	const latest = useRef<GroupOrder | null>(null);
	const [order, setOrder] = useState<GroupOrder | null>(null);
	const show = (next: GroupOrder | null) => {
		latest.current = next;
		setOrder(next);
	};
	return {
		order,
		start: show,
		over: (event: DragOverEvent) => {
			const current = latest.current;
			if (!current || !isSortable(event.operation.source)) return;
			const next = move(current, event);
			if (next !== current) show(next);
		},
		end: () => {
			const last = latest.current;
			show(null);
			return last;
		},
	};
}
