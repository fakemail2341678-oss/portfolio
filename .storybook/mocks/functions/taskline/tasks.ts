import { fn } from "storybook/test";
import type { QuickAddContext, TaskDraft } from "../../../../src/features/taskline/lib/quick-add";
import type {
	BulkResult,
	ProjectActivity,
	ProjectRev,
	ProjectTasks,
	TaskDetail,
	TaskSummary,
	TrashedTask,
} from "../../../../src/features/taskline/types";
import type { Paged } from "../../../../src/lib/list/paging";
import { sampleProjectTasks, sampleTaskDetail, sampleTasks } from "../../taskline";

// Stand-ins for src/functions/taskline/tasks.ts.
export const listTasklineTasks = fn(async (): Promise<ProjectTasks> => sampleProjectTasks).mockName(
	"listTasklineTasks",
);
export const getTasklineTask = fn(async (): Promise<TaskDetail> => sampleTaskDetail).mockName("getTasklineTask");
export const createTasklineTask = fn(
	async (_options: { data: unknown }): Promise<TaskDetail> => sampleTaskDetail,
).mockName("createTasklineTask");
export const updateTasklineTask = fn(
	async (_options: { data: unknown }): Promise<TaskDetail> => sampleTaskDetail,
).mockName("updateTasklineTask");
export const setTasklineTaskField = fn(
	async (_options: { data: unknown }): Promise<TaskDetail> => sampleTaskDetail,
).mockName("setTasklineTaskField");
export const moveTasklineTask = fn(
	async (_options: { data: unknown }): Promise<TaskSummary> => sampleTasks[0] as TaskSummary,
).mockName("moveTasklineTask");
export const setTasklineChecklist = fn(
	async (_options: { data: unknown }): Promise<TaskDetail> => sampleTaskDetail,
).mockName("setTasklineChecklist");
export const trashTasklineTask = fn(async (_options: { data: unknown }): Promise<void> => undefined).mockName(
	"trashTasklineTask",
);
export const restoreTasklineTask = fn(
	async (_options: { data: unknown }): Promise<TaskDetail> => sampleTaskDetail,
).mockName("restoreTasklineTask");
export const listTasklineTrash = fn(async (): Promise<TrashedTask[]> => []).mockName("listTasklineTrash");
export const listTasklineTaskPage = fn(
	async (): Promise<Paged<TaskSummary>> => ({ items: sampleTasks, total: sampleTasks.length, page: 1, pageCount: 1 }),
).mockName("listTasklineTaskPage");
export const updateTasklineTasks = fn(
	async (_options: { data: unknown }): Promise<BulkResult> => ({ count: 1 }),
).mockName("updateTasklineTasks");
export const purgeTasklineTask = fn(async (_options: { data: unknown }): Promise<void> => undefined).mockName(
	"purgeTasklineTask",
);
export const listTasklineProjectActivity = fn(async (): Promise<ProjectActivity[]> => []).mockName(
	"listTasklineProjectActivity",
);
export const getTasklineProjectRev = fn(
	async (): Promise<ProjectRev> => ({ rev: sampleProjectTasks.project.rev, live: null }),
).mockName("getTasklineProjectRev");
export const getTasklineTaskSummary = fn(
	async (_options: { data: unknown }): Promise<string> =>
		"The homepage design is in review with Asha. The copy is done; the hero image is still to come.",
).mockName("getTasklineTaskSummary");
export const getTasklineQuickAdd = fn(
	async (_options: { data: unknown }): Promise<QuickAddContext> => ({
		members: sampleProjectTasks.members.map(({ id, name }) => ({ id, name })),
		labels: sampleProjectTasks.labels,
		today: sampleProjectTasks.today,
		ai: true,
	}),
).mockName("getTasklineQuickAdd");
export const getTasklineTaskDraft = fn(
	async (_options: { data: unknown }): Promise<TaskDraft> => ({
		title: "Fix login",
		assigneeId: sampleProjectTasks.members[0]?.id ?? null,
		labelIds: [],
		dueOn: null,
		priority: null,
	}),
).mockName("getTasklineTaskDraft");
export const getTasklineSubtaskSuggestions = fn(
	async (_options: { data: unknown }): Promise<string[]> => ["Pick the hero image", "Review the layout on a phone"],
).mockName("getTasklineSubtaskSuggestions");
