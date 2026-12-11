import { createServerFn } from "@tanstack/react-start";
import { type QuickAddContext, type TaskDraft, taskDraftInputSchema } from "@/features/taskline/lib/quick-add";
import {
	bulkTasksInputSchema,
	createTaskInputSchema,
	moveTaskInputSchema,
	patchTaskInputSchema,
	projectInputSchema,
	setChecklistInputSchema,
	taskInputSchema,
	taskListInputSchema,
	updateTaskInputSchema,
} from "@/features/taskline/schema";
import type {
	BulkResult,
	ProjectActivity,
	ProjectRev,
	ProjectTasks,
	TaskDetail,
	TaskSummary,
	TrashedTask,
} from "@/features/taskline/types";
import { zodInput } from "@/functions/_lib/validator";
import type { Paged } from "@/lib/list/paging";
import { requireTasklineUser, withTasklineServices } from "@/middleware/taskline";
import { getLocale } from "@/paraglide/runtime";
import * as assist from "@/server/taskline/assist/service";
import * as quickAdd from "@/server/taskline/tasks/quick-add";
import * as tasks from "@/server/taskline/tasks/service";

/** Taskline's tasks: a project's tasks, one task, and every change to one. */

// list: whole, a project's tasks outside the trash: the board, backlog, calendar and timeline place every one (0227, taskline.md's first pitfall).
export const listTasklineTasks = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(({ data, context }): Promise<ProjectTasks> => tasks.listTasks(context, data.ws, data.key));

export const getTasklineTask = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskInputSchema))
	.handler(({ data, context }): Promise<TaskDetail> => tasks.getTask(context, data.ws, data.ref));

export const createTasklineTask = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(createTaskInputSchema))
	.handler(({ data, context }): Promise<TaskDetail> => tasks.createTask(context, data));

export const updateTasklineTask = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(updateTaskInputSchema))
	.handler(({ data, context }): Promise<TaskDetail> => tasks.updateTask(context, data));

export const setTasklineTaskField = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(patchTaskInputSchema))
	.handler(({ data, context }): Promise<TaskDetail> => tasks.patchTask(context, data));

export const moveTasklineTask = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(moveTaskInputSchema))
	.handler(({ data, context }): Promise<TaskSummary> => tasks.moveTask(context, data));

export const setTasklineChecklist = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(setChecklistInputSchema))
	.handler(({ data, context }): Promise<TaskDetail> => tasks.setChecklist(context, data));

export const trashTasklineTask = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskInputSchema))
	.handler(({ data, context }): Promise<void> => tasks.trashTask(context, data.ws, data.ref));

export const restoreTasklineTask = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskInputSchema))
	.handler(({ data, context }): Promise<TaskDetail> => tasks.restoreTask(context, data.ws, data.ref));

// list: bounded, a project's trash, emptied by the daily job after the workspace's trash days (30 by default).
export const listTasklineTrash = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(({ data, context }): Promise<TrashedTask[]> => tasks.listTrash(context, data.ws, data.key));

export const listTasklineTaskPage = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskListInputSchema))
	.handler(({ data, context }): Promise<Paged<TaskSummary>> => tasks.listTaskPage(context, data));

export const updateTasklineTasks = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(bulkTasksInputSchema))
	.handler(({ data, context }): Promise<BulkResult> => tasks.bulkUpdate(context, data));

export const purgeTasklineTask = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskInputSchema))
	.handler(({ data, context }): Promise<void> => tasks.purgeTask(context, data.ws, data.ref));

// list: bounded, the project's latest 30 changes, its overview's column; the whole history is the admin's Activity feed.
export const listTasklineProjectActivity = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(({ data, context }): Promise<ProjectActivity[]> => tasks.listProjectActivity(context, data.ws, data.key));

/**
 * Polled by open pages (decision 0209): a changed rev refetches the page's data. With the realtime
 * service it carries the page's live channel and token too, and a page that hears `changed` asks it again (0383).
 */
export const getTasklineProjectRev = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(({ data, context }): Promise<ProjectRev> => tasks.getProjectRev(context, data.ws, data.key));

/*
 * The AI helpers on a task (decision 0378), each on a member's click: POST, as each spends the
 * app's daily allowance. Neither saves anything.
 */

/** A few sentences on where the task stands, from its fields, history and conversation. */
export const getTasklineTaskSummary = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskInputSchema))
	.handler(({ data, context }): Promise<string> => assist.summarizeTask(context, data.ws, data.ref, getLocale()));

/** Subtasks the task could be broken into (titles only: the member adds the ones they keep). */
export const getTasklineSubtaskSuggestions = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskInputSchema))
	.handler(({ data, context }): Promise<string[]> => assist.suggestSubtasks(context, data.ws, data.ref, getLocale()));

/*
 * Quick add (decision 0479): the new-task dialog reads a line ("Fix login @asha #bug due fri p1")
 * by rules in the browser, against the names read here; on a click, Gemini reads it instead.
 */

/** Who and what a line can name in the project (its members and labels), its today, and whether the AI reading is offered. */
export const getTasklineQuickAdd = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(projectInputSchema))
	.handler(({ data, context }): Promise<QuickAddContext> => quickAdd.quickAddContext(context, data.ws, data.key));

/** A line read by the AI into a draft task (nothing is saved): POST, as it spends the app's daily allowance. */
export const getTasklineTaskDraft = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(taskDraftInputSchema))
	.handler(({ data, context }): Promise<TaskDraft> => quickAdd.draftTask(context, data));
