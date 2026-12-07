import { createServerFn } from "@tanstack/react-start";
import {
	createProjectInputSchema,
	deleteProjectUpdateInputSchema,
	listProjectsInputSchema,
	postProjectUpdateInputSchema,
	projectInputSchema,
	removeProjectMemberInputSchema,
	setProjectArchivedInputSchema,
	setProjectMemberInputSchema,
	setProjectStarInputSchema,
	setProjectStateInputSchema,
	updateProjectInputSchema,
} from "@/features/taskline/schema";
import type { ProjectDetail, ProjectMemberView, ProjectSummary, ProjectUpdate } from "@/features/taskline/types";
import { zodInput } from "@/functions/_lib/validator";
import { requireTasklineUser, withTasklineServices } from "@/middleware/taskline";
import * as projects from "@/server/taskline/projects/service";
import * as updates from "@/server/taskline/projects/updates";

/** Taskline's projects: the directory, the project form, state, archive, stars and project members. */

// list: bounded, the projects the caller may see in one workspace, within its project quota (500 in the team, 5 in a sandbox), the directory's cards.
export const listTasklineProjects = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(listProjectsInputSchema))
	.handler(({ data, context }): Promise<ProjectSummary[]> => projects.listProjects(context, data));

export const createTasklineProject = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(createProjectInputSchema))
	.handler(({ data, context }): Promise<ProjectDetail> => projects.createProject(context, data));

export const updateTasklineProject = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(updateProjectInputSchema))
	.handler(({ data, context }): Promise<ProjectDetail> => projects.updateProject(context, data));

export const setTasklineProjectState = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(setProjectStateInputSchema))
	.handler(({ data, context }): Promise<ProjectDetail> => projects.setProjectState(context, data));

export const setTasklineProjectArchived = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(setProjectArchivedInputSchema))
	.handler(({ data, context }): Promise<ProjectDetail> => projects.setProjectArchived(context, data));

export const setTasklineProjectStar = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(setProjectStarInputSchema))
	.handler(({ data, context }): Promise<void> => projects.setProjectStar(context, data));

export const joinTasklineProject = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(({ data, context }): Promise<ProjectDetail> => projects.joinProject(context, data));

// list: bounded, a project's members (a subset of the workspace's people), the members settings page and the pickers.
export const listTasklineProjectMembers = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(
		({ data, context }): Promise<ProjectMemberView[]> => projects.listProjectMembers(context, data.ws, data.key),
	);

export const setTasklineProjectMember = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(setProjectMemberInputSchema))
	.handler(({ data, context }): Promise<ProjectMemberView[]> => projects.setProjectMember(context, data));

export const removeTasklineProjectMember = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(removeProjectMemberInputSchema))
	.handler(({ data, context }): Promise<ProjectMemberView[]> => projects.removeProjectMember(context, data));

/** Task 57: how the project is doing, posted by whoever may run it. */
// list: bounded, the project's latest 20 updates (UPDATES_SHOWN), its overview's column.
export const listTasklineProjectUpdates = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(({ data, context }): Promise<ProjectUpdate[]> => updates.listProjectUpdates(context, data));

export const createTasklineProjectUpdate = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(postProjectUpdateInputSchema))
	.handler(({ data, context }): Promise<ProjectUpdate> => updates.postProjectUpdate(context, data));

export const deleteTasklineProjectUpdate = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(deleteProjectUpdateInputSchema))
	.handler(({ data, context }): Promise<void> => updates.deleteProjectUpdate(context, data));
