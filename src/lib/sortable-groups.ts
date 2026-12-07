/**
 * Several sortable lists dragged between (a board's columns, a backlog's sprints), as
 * ids by group: what `useSortableGroups` keeps while a drag goes on (decision 0394).
 * Pure, so the lists' views and the tests read an order the same way.
 */

/** Each group's item ids, in order (the record `move()` from `@dnd-kit/helpers` reorders). */
export type GroupOrder = Record<string, string[]>;

/** The order of lists as they are: a drag's starting point. */
export const groupOrder = (lists: Iterable<readonly [string, ReadonlyArray<{ id: string }>]>): GroupOrder =>
	Object.fromEntries([...lists].map(([group, items]) => [group, items.map((item) => item.id)]));

/**
 * One list as a drag has ordered it: the items `order` puts in `group`, in its order, then
 * the list's items the order doesn't name (one that arrived during the drag, or a list
 * the drag isn't in). An id whose item is gone is skipped.
 */
export function arrangeGroup<T extends { id: string }>(
	order: GroupOrder | null,
	group: string,
	items: ReadonlyArray<T>,
	all: ReadonlyArray<T>,
): ReadonlyArray<T> {
	if (!order) return items;
	const placed = new Set(Object.values(order).flat());
	const byId = new Map(all.map((item) => [item.id, item]));
	return [...(order[group] ?? []).flatMap((id) => byId.get(id) ?? []), ...items.filter((item) => !placed.has(item.id))];
}

/** Where an item is in `order`: its group and index there. */
export function groupPlace(order: GroupOrder, id: string): { group: string; index: number } | null {
	for (const [group, ids] of Object.entries(order)) {
		const index = ids.indexOf(id);
		if (index >= 0) return { group, index };
	}
	return null;
}
