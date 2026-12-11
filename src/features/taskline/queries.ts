import { keepPreviousData, mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	createTasklineAutomation,
	deleteTasklineAutomation,
	listTasklineAutomations,
	setTasklineAutomationEnabled,
	updateTasklineAutomation,
} from "@/functions/taskline/automations";
import {
	addTasklineComment,
	addTasklineTaskFiles,
	deleteTasklineComment,
	followTasklineTask,
	removeTasklineTaskFile,
	updateTasklineComment,
} from "@/functions/taskline/collab";
import { createTasklineField, deleteTasklineField, updateTasklineField } from "@/functions/taskline/fields";
import {
	createTasklineSavedView,
	deleteTasklineSavedView,
	importTasklineTasks,
	listTasklineFindResults,
	listTasklineSavedViews,
	searchTasklineTasks,
} from "@/functions/taskline/find";
import { getTasklineNav, listMyTasklineTasks } from "@/functions/taskline/home";
import {
	addTasklinePushSubscription,
	getTasklineNotifySettings,
	getTasklinePushSettings,
	getTasklineUnread,
	listTasklineInbox,
	removeTasklinePushSubscription,
	setTasklineNotificationsRead,
	setTasklineNotifySettings,
} from "@/functions/taskline/inbox";
import {
	createTasklineProject,
	createTasklineProjectUpdate,
	deleteTasklineProjectUpdate,
	joinTasklineProject,
	listTasklineProjectMembers,
	listTasklineProjects,
	listTasklineProjectUpdates,
	removeTasklineProjectMember,
	setTasklineProjectArchived,
	setTasklineProjectMember,
	setTasklineProjectStar,
	setTasklineProjectState,
	updateTasklineProject,
} from "@/functions/taskline/projects";
import { getTasklineProjectReports } from "@/functions/taskline/reports";
import {
	completeTasklineSprint,
	createTasklineSprint,
	deleteTasklineSprint,
	getTasklineSprintReport,
	reorderTasklineTask,
	startTasklineSprint,
	updateTasklineSprint,
} from "@/functions/taskline/sprints";
import {
	createTasklineTask,
	getTasklineProjectRev,
	getTasklineQuickAdd,
	getTasklineSubtaskSuggestions,
	getTasklineTask,
	getTasklineTaskDraft,
	getTasklineTaskSummary,
	listTasklineProjectActivity,
	listTasklineTaskPage,
	listTasklineTasks,
	listTasklineTrash,
	moveTasklineTask,
	purgeTasklineTask,
	restoreTasklineTask,
	setTasklineChecklist,
	setTasklineTaskField,
	trashTasklineTask,
	updateTasklineTask,
	updateTasklineTasks,
} from "@/functions/taskline/tasks";
import { listTasklineTemplates } from "@/functions/taskline/templates";
import {
	copyTasklineTimesheetWeek,
	deleteTasklineTimeEntry,
	getTasklineProjectTime,
	getTasklineTimesheet,
	recordTasklineTime,
	setTasklineTimesheetCell,
	startTasklineTimer,
	stopTasklineTimer,
	updateTasklineTimeEntry,
} from "@/functions/taskline/time";
import {
	addTasklineDependency,
	createTasklineMilestone,
	deleteTasklineMilestone,
	removeTasklineDependency,
	updateTasklineMilestone,
} from "@/functions/taskline/timeline";
import {
	createTasklineLabel,
	createTasklineStatus,
	deleteTasklineLabel,
	deleteTasklineStatus,
	updateTasklineLabel,
	updateTasklineStatus,
} from "@/functions/taskline/workflow";
import { getTasklineWorkspace, listTasklineMembers, startTasklineSandbox } from "@/functions/taskline/workspaces";
import { deletedAlready } from "@/lib/crud/write-endings";
import { feedQueryOptions } from "@/lib/list/feed";
import type { PushEndpointInput, PushSubscriptionInput } from "@/lib/push/schema";
import { poll } from "@/lib/query";
import { tasklineKeys } from "./keys";
import type {
	AddCommentInput,
	BulkTasksInput,
	CompleteSprintInput,
	CreateAutomationInput,
	CreateFieldInput,
	CreateLabelInput,
	CreateMilestoneInput,
	CreateProjectInput,
	CreateSprintInput,
	CreateStatusInput,
	CreateTaskInput,
	DeleteProjectUpdateInput,
	DependencyInput,
	ImportTasksInput,
	LogTimeInput,
	MarkReadInput,
	NotifySettingsInput,
	PatchTaskInput,
	PostProjectUpdateInput,
	SaveViewInput,
	SetProjectStateInput,
	TaskListInput,
	TimesheetCellInput,
	ToggleAutomationInput,
	UpdateAutomationInput,
	UpdateCommentInput,
	UpdateFieldInput,
	UpdateLabelInput,
	UpdateMilestoneInput,
	UpdateProjectInput,
	UpdateSprintInput,
	UpdateStatusInput,
	UpdateTaskInput,
	UpdateTimeEntryInput,
} from "./schema";
import type { InboxSearch } from "./search";
import type { ChecklistItem, ProjectRole, ReportRange, SavedViewKind } from "./types";

/** A project's automations (its lead's settings page). */
export const projectAutomationsQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		queryKey: tasklineKeys.automations(userId, ws, key),
		queryFn: () => listTasklineAutomations({ data: { ws, key } }),
	});

/** My timesheet: the week holding `week` (any of its days). */
export const timesheetQueryOptions = (userId: string, ws: string, week: string) =>
	queryOptions({
		queryKey: tasklineKeys.timesheet(userId, ws, week),
		queryFn: () => getTasklineTimesheet({ data: { ws, week } }),
		placeholderData: keepPreviousData,
	});

/** A project's estimate against actual. */
export const projectTimeQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		queryKey: tasklineKeys.projectTime(userId, ws, key),
		queryFn: () => getTasklineProjectTime({ data: { ws, key } }),
	});

/** What "New project" offers: the built-ins and the team's own (loaded when the dialog opens). */
export const templatesQueryOptions = (userId: string, ws: string) =>
	queryOptions({
		queryKey: tasklineKeys.templates(userId, ws),
		queryFn: () => listTasklineTemplates({ data: { ws } }),
	});

/** A project's reports over some weeks. */
export const projectReportsQueryOptions = (userId: string, ws: string, key: string, range: ReportRange) =>
	queryOptions({
		queryKey: tasklineKeys.reports(userId, ws, key, range),
		queryFn: () => getTasklineProjectReports({ data: { ws, key, range } }),
	});

/** A project's updates, newest first (the overview). */
export const projectUpdatesQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		queryKey: tasklineKeys.updates(userId, ws, key),
		queryFn: () => listTasklineProjectUpdates({ data: { ws, key } }),
	});

/** A sprint's report: its days, today's totals and the velocity. */
export const sprintReportQueryOptions = (userId: string, ws: string, key: string, id: string) =>
	queryOptions({
		queryKey: tasklineKeys.sprintReport(userId, ws, key, id),
		queryFn: () => getTasklineSprintReport({ data: { ws, key, id } }),
	});

/** A project's saved views of one kind (the list's, the board's, the calendar's "Views" menu). */
export const savedViewsQueryOptions = (userId: string, ws: string, key: string, view: SavedViewKind) =>
	queryOptions({
		queryKey: tasklineKeys.views(userId, ws, key, view),
		queryFn: () => listTasklineSavedViews({ data: { ws, key, view } }),
	});

/** /$ws/search's page of results (an empty question asks nothing). */
export const searchQueryOptions = (userId: string, ws: string, q: string, page: number) =>
	queryOptions({
		queryKey: tasklineKeys.search(userId, ws, q, page),
		queryFn: () => searchTasklineTasks({ data: { ws, q, page } }),
		placeholderData: keepPreviousData,
	});

/** The palette's tasks for what's typed (two characters at least). */
export const findTasksQueryOptions = (userId: string, q: string) =>
	queryOptions({
		queryKey: tasklineKeys.find(userId, q),
		queryFn: () => listTasklineFindResults({ data: { q } }),
		enabled: q.trim().length >= 2,
		staleTime: 30_000,
		placeholderData: keepPreviousData,
	});

/** The inbox's pages, newest first (the cursor contract, 0323): `loadFeed` in the loader, `useFeed` on the page. */
export const inboxFeedQueryOptions = (userId: string, search: InboxSearch) =>
	feedQueryOptions({
		queryKey: tasklineKeys.inboxFeed(userId, search),
		search,
		read: (data) => listTasklineInbox({ data }),
	});

/** The sidebar's unread count: polled every minute while the tab is visible; the first tick waits (0306). */
export const unreadQueryOptions = (userId: string) =>
	queryOptions({ queryKey: tasklineKeys.unread(userId), queryFn: () => getTasklineUnread(), ...poll(60_000) });

export const notifySettingsQueryOptions = (userId: string) =>
	queryOptions({ queryKey: tasklineKeys.notifySettings(userId), queryFn: () => getTasklineNotifySettings() });

/** Push on this device (decision 0380), for "My settings". */
export const pushSettingsQueryOptions = (userId: string) =>
	queryOptions({ queryKey: tasklineKeys.pushSettings(userId), queryFn: () => getTasklinePushSettings() });

export const tasklineNavQueryOptions = (userId: string) =>
	queryOptions({ queryKey: tasklineKeys.nav(userId), queryFn: () => getTasklineNav() });

export const myTasksQueryOptions = (userId: string) =>
	queryOptions({ queryKey: tasklineKeys.myTasks(userId), queryFn: () => listMyTasklineTasks() });

export const workspaceQueryOptions = (userId: string, ws: string) =>
	queryOptions({
		queryKey: tasklineKeys.workspace(userId, ws),
		queryFn: () => getTasklineWorkspace({ data: { ws } }),
	});

/** The workspace's active members (pickers: a project's new member, an assignee). */
export const workspaceMembersQueryOptions = (userId: string, ws: string) =>
	queryOptions({
		queryKey: tasklineKeys.members(userId, ws),
		queryFn: () => listTasklineMembers({ data: { ws } }),
	});

export const projectsQueryOptions = (userId: string, ws: string, archived: boolean) =>
	queryOptions({
		queryKey: tasklineKeys.projects(userId, ws, archived),
		queryFn: () => listTasklineProjects({ data: { ws, archived } }),
	});

/** A project with its statuses, labels, members and tasks: the layout loads it for every view. */
export const projectTasksQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		queryKey: tasklineKeys.projectTasks(userId, ws, key),
		queryFn: () => listTasklineTasks({ data: { ws, key } }),
	});

export const projectMembersQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		queryKey: [...tasklineKeys.project(userId, ws, key), "members"],
		queryFn: () => listTasklineProjectMembers({ data: { ws, key } }),
	});

/** Decision 0479: what the new-task dialog reads a quick-add line against, asked for once a project is chosen. */
export const quickAddQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		queryKey: [...tasklineKeys.project(userId, ws, key), "quick-add"],
		queryFn: () => getTasklineQuickAdd({ data: { ws, key } }),
	});

export const projectActivityQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		queryKey: [...tasklineKeys.project(userId, ws, key), "activity"],
		queryFn: () => listTasklineProjectActivity({ data: { ws, key } }),
	});

export const projectTrashQueryOptions = (userId: string, ws: string, key: string) =>
	queryOptions({
		// The trash's collection reads this key (settings/collection.ts).
		queryKey: [...tasklineKeys.project(userId, ws, key), "trash"],
		queryFn: () => listTasklineTrash({ data: { ws, key } }),
	});

/** The list view's page; the previous page stays on screen while the next loads. */
export const taskPageQueryOptions = (userId: string) => (input: TaskListInput) =>
	queryOptions({
		queryKey: tasklineKeys.taskPage(userId, input),
		queryFn: () => listTasklineTaskPage({ data: input }),
		placeholderData: keepPreviousData,
	});

export const taskQueryOptions = (userId: string, ws: string, ref: string) =>
	queryOptions({
		queryKey: tasklineKeys.task(userId, ws, ref),
		queryFn: () => getTasklineTask({ data: { ws, ref } }),
	});

/** How often an open project page polls its rev (decision 0209): 10 s, or a minute while its live channel is connected (0383). */
const REV_POLL_MS = 10_000;
const REV_POLL_LIVE_MS = 60_000;

/**
 * The project's rev, polled while the page is visible (decision 0209), and on focus. It's the
 * question "did anything change?"; the server render's answer holds until the first tick (0306).
 * With the realtime service, the live channel asks it the moment something did (0383).
 */
export const projectRevQueryOptions = (userId: string, ws: string, key: string, live = false) =>
	queryOptions({
		queryKey: [...tasklineKeys.project(userId, ws, key), "rev"],
		queryFn: () => getTasklineProjectRev({ data: { ws, key } }),
		...poll(live ? REV_POLL_LIVE_MS : REV_POLL_MS),
	});

/**
 * A write the write engine runs (useCrudMutation, decisions 0305, 0325): the caller's `invalidate`
 * (`tasklineKeys.user`, or the inbox's and a view's own keys) refreshes everything inside the
 * write, so it carries no refresh of its own. Every Taskline write is one.
 */
const engineWrite = <TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) =>
	mutationOptions({ mutationFn });

/** Every write the views, the task and the lead's settings make. */
export const tasklineMutations = {
	createTask: () => engineWrite((input: CreateTaskInput) => createTasklineTask({ data: input })),
	/**
	 * A subtask, which shows in its parent's row (decision 0324). It answers with its reference
	 * only: the new task's version is not the parent's, and the parent's next edit, queued behind
	 * it, must keep chaining from the parent's own.
	 */
	createSubtask: () =>
		engineWrite(async (input: CreateTaskInput & { parentId: string }) => {
			const { ref } = await createTasklineTask({ data: input });
			return { ref };
		}),
	updateTask: () => engineWrite((input: UpdateTaskInput) => updateTasklineTask({ data: input })),
	patchTask: () => engineWrite((input: PatchTaskInput) => setTasklineTaskField({ data: input })),
	moveTask: () =>
		engineWrite((input: { ws: string; ref: string; statusId: string; position: string }) =>
			moveTasklineTask({ data: input }),
		),
	/** Task 52: a task's place in the backlog, its sprint and rank. */
	reorderTask: () =>
		engineWrite((input: { ws: string; ref: string; sprintId: string | null; rank: string }) =>
			reorderTasklineTask({ data: input }),
		),
	setChecklist: () =>
		engineWrite((input: { ws: string; ref: string; checklist: ChecklistItem[] }) =>
			setTasklineChecklist({ data: input }),
		),
	/** Sent again after it landed, it finds the task in the trash and does nothing (decision 0324). */
	trashTask: () => engineWrite((input: { ws: string; ref: string }) => trashTasklineTask({ data: input })),
	restoreTask: () => engineWrite((input: { ws: string; ref: string }) => restoreTasklineTask({ data: input })),
	purgeTask: () => engineWrite((input: { ws: string; ref: string }) => purgeTasklineTask({ data: input })),
	bulk: () => engineWrite((input: BulkTasksInput) => updateTasklineTasks({ data: input })),
	/** Decision 0378: the AI's summary of a task, and subtasks it drafts (nothing is saved). */
	summarizeTask: () => engineWrite((input: { ws: string; ref: string }) => getTasklineTaskSummary({ data: input })),
	suggestSubtasks: () =>
		engineWrite((input: { ws: string; ref: string }) => getTasklineSubtaskSuggestions({ data: input })),
	/** Decision 0479: a quick-add line read by the AI (nothing is saved). */
	draftTask: () =>
		engineWrite((input: { ws: string; key: string; text: string }) => getTasklineTaskDraft({ data: input })),
	updateProject: () => engineWrite((input: UpdateProjectInput) => updateTasklineProject({ data: input })),
	setProjectState: () => engineWrite((input: SetProjectStateInput) => setTasklineProjectState({ data: input })),
	postProjectUpdate: () => engineWrite((input: PostProjectUpdateInput) => createTasklineProjectUpdate({ data: input })),
	deleteProjectUpdate: () =>
		engineWrite((input: DeleteProjectUpdateInput) =>
			deleteTasklineProjectUpdate({ data: input }).catch(deletedAlready),
		),
	joinProject: () => engineWrite((input: { ws: string; key: string }) => joinTasklineProject({ data: input })),
	setArchived: () =>
		engineWrite((input: { ws: string; key: string; archived: boolean }) => setTasklineProjectArchived({ data: input })),
	setProjectMember: () =>
		engineWrite((input: { ws: string; key: string; memberId: string; role: ProjectRole }) =>
			setTasklineProjectMember({ data: input }),
		),
	removeProjectMember: () =>
		engineWrite((input: { ws: string; key: string; memberId: string }) => removeTasklineProjectMember({ data: input })),
	createStatus: () => engineWrite((input: CreateStatusInput) => createTasklineStatus({ data: input })),
	updateStatus: () => engineWrite((input: UpdateStatusInput) => updateTasklineStatus({ data: input })),
	deleteStatus: () =>
		engineWrite((input: { ws: string; key: string; id: string; moveTo?: string }) =>
			deleteTasklineStatus({ data: input }).catch(deletedAlready),
		),
	createLabel: () => engineWrite((input: CreateLabelInput) => createTasklineLabel({ data: input })),
	updateLabel: () => engineWrite((input: UpdateLabelInput) => updateTasklineLabel({ data: input })),
	deleteLabel: () =>
		engineWrite((input: { ws: string; key: string; id: string }) =>
			deleteTasklineLabel({ data: input }).catch(deletedAlready),
		),
	/** Task 55: a project's own custom fields. */
	createField: () => engineWrite((input: CreateFieldInput) => createTasklineField({ data: input })),
	updateField: () => engineWrite((input: UpdateFieldInput) => updateTasklineField({ data: input })),
	deleteField: () =>
		engineWrite((input: { ws: string; key: string; id: string }) =>
			deleteTasklineField({ data: input }).catch(deletedAlready),
		),
	/** Task 56: a project's own automations. */
	createAutomation: () => engineWrite((input: CreateAutomationInput) => createTasklineAutomation({ data: input })),
	updateAutomation: () => engineWrite((input: UpdateAutomationInput) => updateTasklineAutomation({ data: input })),
	toggleAutomation: () => engineWrite((input: ToggleAutomationInput) => setTasklineAutomationEnabled({ data: input })),
	deleteAutomation: () =>
		engineWrite((input: { ws: string; key: string; id: string }) =>
			deleteTasklineAutomation({ data: input }).catch(deletedAlready),
		),
	addComment: () => engineWrite((input: AddCommentInput) => addTasklineComment({ data: input })),
	updateComment: () => engineWrite((input: UpdateCommentInput) => updateTasklineComment({ data: input })),
	deleteComment: () =>
		engineWrite((input: { ws: string; ref: string; id: string }) =>
			deleteTasklineComment({ data: input }).catch(deletedAlready),
		),
	watch: () =>
		engineWrite((input: { ws: string; ref: string; watching: boolean }) => followTasklineTask({ data: input })),
	addFiles: () =>
		engineWrite((input: { ws: string; ref: string; ids: string[] }) => addTasklineTaskFiles({ data: input })),
	removeFile: () =>
		engineWrite((input: { ws: string; ref: string; id: string }) => removeTasklineTaskFile({ data: input })),
	markRead: () => engineWrite((input: MarkReadInput) => setTasklineNotificationsRead({ data: input })),
	/** A new view sends the browser's id; a name already used saves over that view (decision 0325). */
	saveView: () => engineWrite((input: SaveViewInput) => createTasklineSavedView({ data: input })),
	deleteView: () =>
		engineWrite((input: { ws: string; key: string; id: string; view: SavedViewKind }) =>
			deleteTasklineSavedView({ data: { ws: input.ws, key: input.key, id: input.id } }).catch(deletedAlready),
		),
	importTasks: () => engineWrite((input: ImportTasksInput) => importTasklineTasks({ data: input })),
	saveNotifySettings: () => engineWrite((input: NotifySettingsInput) => setTasklineNotifySettings({ data: input })),
	addPushSubscription: () =>
		engineWrite((input: PushSubscriptionInput) => addTasklinePushSubscription({ data: input })),
	removePushSubscription: () =>
		engineWrite((input: PushEndpointInput) => removeTasklinePushSubscription({ data: input })),
	createSprint: () => engineWrite((input: CreateSprintInput) => createTasklineSprint({ data: input })),
	updateSprint: () => engineWrite((input: UpdateSprintInput) => updateTasklineSprint({ data: input })),
	deleteSprint: () =>
		engineWrite((input: { ws: string; key: string; id: string }) =>
			deleteTasklineSprint({ data: input }).catch(deletedAlready),
		),
	startSprint: () =>
		engineWrite((input: { ws: string; key: string; id: string }) => startTasklineSprint({ data: input })),
	completeSprint: () => engineWrite((input: CompleteSprintInput) => completeTasklineSprint({ data: input })),
	startTimer: () => engineWrite((input: { ws: string; ref: string }) => startTasklineTimer({ data: input })),
	stopTimer: () => engineWrite((_: undefined) => stopTasklineTimer()),
	logTime: () => engineWrite((input: LogTimeInput) => recordTasklineTime({ data: input })),
	updateTimeEntry: () => engineWrite((input: UpdateTimeEntryInput) => updateTasklineTimeEntry({ data: input })),
	deleteTimeEntry: () =>
		engineWrite((input: { ws: string; id: string }) => deleteTasklineTimeEntry({ data: input }).catch(deletedAlready)),
	setTimesheetCell: () => engineWrite((input: TimesheetCellInput) => setTasklineTimesheetCell({ data: input })),
	copyWeek: () => engineWrite((input: { ws: string; week: string }) => copyTasklineTimesheetWeek({ data: input })),
	createMilestone: () => engineWrite((input: CreateMilestoneInput) => createTasklineMilestone({ data: input })),
	updateMilestone: () => engineWrite((input: UpdateMilestoneInput) => updateTasklineMilestone({ data: input })),
	deleteMilestone: () =>
		engineWrite((input: { ws: string; key: string; id: string }) =>
			deleteTasklineMilestone({ data: input }).catch(deletedAlready),
		),
	addDependency: () => engineWrite((input: DependencyInput) => addTasklineDependency({ data: input })),
	removeDependency: () => engineWrite((input: DependencyInput) => removeTasklineDependency({ data: input })),

	starProject: () =>
		engineWrite((input: { ws: string; key: string; starred: boolean }) => setTasklineProjectStar({ data: input })),
	createProject: () => engineWrite((input: CreateProjectInput) => createTasklineProject({ data: input })),
	startSandbox: () => engineWrite((_: undefined) => startTasklineSandbox()),
};
