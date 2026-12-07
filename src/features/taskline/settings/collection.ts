import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type {
	Automation,
	ProjectAutomations,
	ProjectTasks,
	TaskField,
	TasklineLabel,
	TasklineStatus,
	TrashedTask,
} from "../types";

/**
 * A project's trash as a TanStack DB collection (decision 0324): the rows of the trash query.
 * A task restored from it leaves the list at once.
 */
export const projectTrashRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<TrashedTask>(`taskline-trash:${userId}:${ws}:${key}`, [
		...tasklineKeys.project(userId, ws, key),
		"trash",
	]),
);

/**
 * A project's statuses (the board's columns) as a TanStack DB collection (decision 0325): the
 * statuses of the project query, as `projectTaskRows` holds its tasks. The workflow settings show
 * them through it, so a new status, a rename, a move and a delete show at once.
 */
export const projectStatusRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<TasklineStatus>(
		`taskline-statuses:${userId}:${ws}:${key}`,
		tasklineKeys.projectTasks(userId, ws, key),
		(cached) => (cached as ProjectTasks | undefined)?.statuses ?? [],
	),
);

/** A project's labels, its own and the workspace's, from the project query (decision 0325). */
export const projectLabelRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<TasklineLabel>(
		`taskline-labels:${userId}:${ws}:${key}`,
		tasklineKeys.projectTasks(userId, ws, key),
		(cached) => (cached as ProjectTasks | undefined)?.labels ?? [],
	),
);

/** A project's custom fields, the workspace's and its own, from the project query (decision 0325). */
export const projectFieldRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<TaskField>(
		`taskline-fields:${userId}:${ws}:${key}`,
		tasklineKeys.projectTasks(userId, ws, key),
		(cached) => (cached as ProjectTasks | undefined)?.fields ?? [],
	),
);

/** A project's own automations, from its automations query (decision 0325). */
export const projectAutomationRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<Automation>(
		`taskline-automations:${userId}:${ws}:${key}`,
		tasklineKeys.automations(userId, ws, key),
		(cached) => (cached as ProjectAutomations | undefined)?.automations ?? [],
	),
);
