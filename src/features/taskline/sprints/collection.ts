import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type { ProjectTasks, SprintSummary } from "../types";

/**
 * A project's active and planned sprints as a TanStack DB collection (decision 0324): the
 * sprints of the project query, as `projectTaskRows` holds its tasks. The backlog shows them
 * through it, so planning, editing, starting and deleting one show at once.
 */
export const projectSprintRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<SprintSummary>(
		`taskline-sprints:${userId}:${ws}:${key}`,
		tasklineKeys.projectTasks(userId, ws, key),
		(cached) => (cached as ProjectTasks | undefined)?.sprints ?? [],
	),
);
