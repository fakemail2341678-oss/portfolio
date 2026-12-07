import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { deletedMessage, useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import type { SavedViewsStore } from "@/components/data-table/saved-views";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import { m } from "@/paraglide/messages";
import { savedViewRows } from "../collection";
import { tasklineKeys } from "../keys";
import { savedViewsQueryOptions, tasklineMutations } from "../queries";
import type { SavedViewKind } from "../types";

/**
 * A project view's saved views (Task 51), kept per member on the server and shared
 * with the project by editors, as the store the "Views" menu reads
 * (components/data-table/saved-views.tsx). Read when the menu is about to open (`load`):
 * the list is inside a closed menu, so the first load asks for nothing (0306, 0323).
 * Saving one (a new one with the browser's id, a name already used over that view) and
 * deleting one (with Undo) show in the menu at once (decision 0325).
 */
export function useSavedViews(userId: string, ws: string, key: string, view: SavedViewKind): SavedViewsStore {
	const [wanted, setWanted] = useState(false);
	const { data } = useQuery({ ...savedViewsQueryOptions(userId, ws, key, view), enabled: wanted });
	const rows = useCrudCollection(savedViewRows(userId, ws, key, view));
	const views = useLiveRows(rows, data?.views) ?? [];
	const invalidate = [tasklineKeys.views(userId, ws, key, view)];
	const save = useCrudMutation(tasklineMutations.saveView(), {
		invalidate,
		optimistic: ({ id, name, search, shared }) => {
			// The server saves over the caller's own view of that name.
			const same = rows.toArray.find((each) => each.mine && each.name === name);
			if (same) {
				updateRows(rows, [same.id], (row) => {
					row.search = search;
					row.shared = shared;
				});
			} else if (id) {
				insertRows(rows, [{ id, name, view, search, shared, author: "", mine: true, canDelete: true }]);
			}
		},
	});
	const remove = useCrudMutation(tasklineMutations.deleteView(), {
		invalidate,
		optimistic: ({ id }) => deleteRows(rows, [id]),
		undo: ({ id }) => deletedMessage(rows, [id], (each) => each.name),
	});
	return {
		views: views.map((each) => ({
			id: each.id,
			name: each.name,
			search: each.search,
			shared: each.shared,
			detail: each.mine ? m.taskline_view_shared_by_you() : m.taskline_view_shared_by({ name: each.author }),
			canDelete: each.canDelete,
		})),
		save: data?.canSave ? async (input) => save.mutate({ ws, key, view, id: newId(), ...input }) : undefined,
		canShare: data?.canShare ?? false,
		remove: async (id) => remove.mutate({ ws, key, id, view }),
		omit: ["page", "task"],
		load: () => setWanted(true),
	};
}
