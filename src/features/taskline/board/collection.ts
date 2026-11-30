import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type { ProjectTasks, TaskSummary } from "../types";

/**
 * A project's tasks as a TanStack DB collection (decision 0324, after 0188 and 0189): the
 * rows of the project query the layout's loader filled, so the board, the calendar, the
 * timeline and the backlog render them on the server (`useLiveRows` over the query's own
 * rows) and show every write of theirs at once. The writes go through the write engine
 * (`useProjectTaskWrites`): a move, an edit, a new task, all through each task's queue.
 * Only those pages and the task's panel import it (below the shell's `<DbScope>`).
 */
export const projectTaskRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<TaskSummary>(
		`taskline-tasks:${userId}:${ws}:${key}`,
		tasklineKeys.projectTasks(userId, ws, key),
		(cached) => (cached as ProjectTasks | undefined)?.tasks ?? [],
	),
);
