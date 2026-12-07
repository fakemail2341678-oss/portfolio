import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type { TaskSummary } from "../types";

/**
 * The list view's rows as a TanStack DB collection (decision 0324): every cached page of a
 * project's list (`tasklineKeys.taskPage`), as an admin list's (0294). The page shows its
 * rows through it, so an inline change, a bulk change and a bulk trash show at once.
 */
export const taskPageRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<TaskSummary>(`taskline-list:${userId}:${ws}:${key}`, [
		...tasklineKeys.project(userId, ws, key),
		"list",
	]),
);
