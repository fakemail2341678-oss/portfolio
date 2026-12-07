import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type { ProjectDetail, ProjectMemberView, ProjectSummary, ProjectTasks, ProjectUpdate } from "../types";
import { memberRow, type ProjectMemberRow } from "./lib/member-rows";

/**
 * A project itself as a TanStack DB collection of one row (decision 0325): the project of the
 * project query. Its frame and its settings show it through this, so a saved form, a new state
 * or health and archiving show at once.
 */
export const projectDetailRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<ProjectDetail>(
		`taskline-project:${userId}:${ws}:${key}`,
		tasklineKeys.projectTasks(userId, ws, key),
		(cached) => {
			const project = (cached as ProjectTasks | undefined)?.project;
			return project ? [project] : [];
		},
	),
);

/** The workspace's projects (the directory, archived or not), so a star shows at once (decision 0325). */
export const projectSummaryRows = collectionPer((userId: string, ws: string) =>
	crudCollection<ProjectSummary>(`taskline-projects:${userId}:${ws}`, [
		...tasklineKeys.workspace(userId, ws),
		"projects",
	]),
);

/** Who is on a project and in which role (its lead's settings): a new member and a role show at once, marked until confirmed. */
export const projectMemberRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<ProjectMemberRow>(
		`taskline-members:${userId}:${ws}:${key}`,
		[...tasklineKeys.project(userId, ws, key), "members"],
		(cached) => ((cached as ProjectMemberView[] | undefined) ?? []).map(memberRow),
	),
);

/** A project's updates (the overview), so deleting one shows at once, with Undo (decision 0325). */
export const projectUpdateRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<ProjectUpdate>(`taskline-updates:${userId}:${ws}:${key}`, tasklineKeys.updates(userId, ws, key)),
);
