import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "./keys";
import type { SavedViewDto, SavedViewKind, SavedViews } from "./types";

/**
 * A project view's saved views as a TanStack DB collection (decision 0325): the views of the
 * Views menu's query, read when the menu is about to open. Saving one and deleting one (with
 * Undo) show in the menu at once.
 */
export const savedViewRows = collectionPer((userId: string, ws: string, key: string, view: SavedViewKind) =>
	crudCollection<SavedViewDto>(
		`taskline-views:${userId}:${ws}:${key}:${view}`,
		tasklineKeys.views(userId, ws, key, view),
		(cached) => (cached as SavedViews | undefined)?.views ?? [],
	),
);
