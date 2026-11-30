import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type { Milestone, ProjectTasks } from "../types";

/**
 * A project's milestones as a TanStack DB collection (decision 0324): the milestones of the
 * project query, as `projectTaskRows` holds its tasks. The milestones page shows them through
 * it, so adding, editing, completing, reordering and deleting one show at once.
 */
export const projectMilestoneRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<Milestone>(
		`taskline-milestones:${userId}:${ws}:${key}`,
		tasklineKeys.projectTasks(userId, ws, key),
		(cached) => (cached as ProjectTasks | undefined)?.milestones ?? [],
	),
);
