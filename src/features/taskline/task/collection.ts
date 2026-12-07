import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type { TaskDetail } from "../types";

/**
 * The open tasks of a workspace as a TanStack DB collection (decision 0305): every cached
 * task query (`tasklineKeys.task`), one row each. The task's panel reads its task through
 * it, and its writes change it through the write engine (useCrudMutation), so several
 * quick changes of one task go through that task's queue, each edit sending the version
 * the one before it returned. Only the panel imports it (below the shell's `<DbScope>`).
 */
export const taskDetailRows = collectionPer((userId: string, ws: string) =>
	crudCollection<TaskDetail>(
		`taskline-task:${userId}:${ws}`,
		[...tasklineKeys.workspace(userId, ws), "task"],
		(cached) => (cached ? [cached as TaskDetail] : []),
	),
);
