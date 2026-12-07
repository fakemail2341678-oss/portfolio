import { toast } from "sonner";
import { useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { deleteRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import type { RowMark } from "@/lib/crud/write-marks";
import { m } from "@/paraglide/messages";
import { projectTaskRows } from "../../board/collection";
import { DRAFT_RANK, draftTask } from "../../board/lib/draft";
import { tasklineKeys } from "../../keys";
import { applyFieldPatch } from "../../lib/fields";
import { taskPageRows } from "../../list/collection";
import { tasklineMutations } from "../../queries";
import type { PatchTaskInput, UpdateTaskInput } from "../../schema";
import type { ChecklistItem, ProjectTasks, TaskDetail, TaskSummary } from "../../types";
import { taskDetailRows } from "../collection";

/** The task as its collection has it now: with the changes still on their way to the server. */
export function useLiveTask(userId: string, ws: string, task: TaskDetail): TaskDetail {
	const tasks = useCrudCollection(taskDetailRows(userId, ws));
	// A task no cached query holds (a story's) is the one given.
	return useLiveRows(tasks, [task])[0] ?? task;
}

/**
 * Whether a write of the task is out (0398): "Saving…" beside its Save until the server has
 * answered, or "Not saved" with Retry and Discard. On a far database a save takes seconds.
 */
export function useTaskMark(userId: string, ws: string, task: TaskDetail): RowMark | undefined {
	const markOf = useRowMarks(useCrudCollection(taskDetailRows(userId, ws)));
	return markOf(task);
}

/**
 * The task's rows: in the panel, and in its project's views behind the sheet (the board, the
 * calendar, the timeline and the backlog over the project's tasks; the list's pages). A
 * change of the panel changes every one of them, so the card behind the sheet moves with it
 * instead of waiting for the lists to be read again, and a write from a view and one from
 * the panel go through the same queue (each row's, decision 0305).
 */
function useTaskRows(userId: string, ws: string, projectKey: string) {
	const panel = useCrudCollection(taskDetailRows(userId, ws));
	const views = useCrudCollection(projectTaskRows(userId, ws, projectKey));
	const pages = useCrudCollection(taskPageRows(userId, ws, projectKey));
	return {
		/** `edit` on the task's row everywhere; `detail` on the panel's only (what a view's row doesn't have). */
		change: (id: string, edit: (row: TaskSummary) => void, detail?: (row: TaskDetail) => void) => {
			updateRows(panel, [id], (row) => {
				edit(row);
				detail?.(row);
			});
			updateRows(views, [id], edit);
			updateRows(pages, [id], edit);
		},
		/** The rows leave the views (the panel keeps its task, shown as trashed). */
		leave: (ids: ReadonlyArray<string>) => {
			deleteRows(views, ids);
			deleteRows(pages, ids);
		},
	};
}

/** How a write of the task ends when the server refuses it: the rows are back, and this says why. */
type Failure = (error: Error) => void;

/**
 * Every write of one task's panel, through the write engine (decision 0305): each change
 * shows at once on the task's row, and the writes go one at a time through the task's
 * queue, so a title saved right after a status change, or twice in a row, sends the
 * version the write before it returned and is never refused as stale by its own
 * predecessor. A refusal puts the task back and `onFailure` says why; a lost answer is
 * tried again (the fields are last-write-wins, the title and description versioned).
 */
export function useTaskWrites(userId: string, ws: string, projectKey: string, task: TaskDetail, onFailure: Failure) {
	const rows = useTaskRows(userId, ws, projectKey);
	const invalidate = [tasklineKeys.user(userId)];
	const change = (edit: (row: TaskSummary) => void, detail?: (row: TaskDetail) => void) =>
		rows.change(task.id, edit, detail);

	const patch = useCrudMutation(tasklineMutations.patchTask(), {
		invalidate,
		optimistic: ({ ws: _ws, ref: _ref, fields, ...changes }: PatchTaskInput) =>
			change((row) => {
				Object.assign(row, changes);
				// Task 55: a patch names some fields; the others keep their values.
				if (fields) row.fields = applyFieldPatch(row.fields, fields);
			}),
		onFailure,
	});
	const move = useCrudMutation(tasklineMutations.moveTask(), {
		invalidate,
		optimistic: ({ statusId, position }) =>
			change((row) => {
				row.statusId = statusId;
				row.position = position;
			}),
		onFailure,
	});
	const checklist = useCrudMutation(tasklineMutations.setChecklist(), {
		invalidate,
		optimistic: ({ checklist: items }) =>
			change(
				(row) => {
					row.checklist = { done: items.filter((item) => item.done).length, total: items.length };
				},
				(row) => {
					row.checklistItems = items;
				},
			),
		onFailure,
	});
	return {
		patch: (changes: Omit<PatchTaskInput, "ws" | "ref">) => patch.mutate({ ws, ref: task.ref, ...changes }),
		move: (statusId: string, position: string) => move.mutate({ ws, ref: task.ref, statusId, position }),
		checklist: (items: ChecklistItem[]) => checklist.mutate({ ws, ref: task.ref, checklist: items }),
	};
}

/**
 * The title and description, saved with the version the edit started from: shown at once,
 * queued behind the task's other writes. `onFailure` gets a refusal (a stale version, a
 * field error) for the form to show.
 */
export function useTaskSave(userId: string, ws: string, projectKey: string, task: TaskDetail, onFailure: Failure) {
	const rows = useTaskRows(userId, ws, projectKey);
	const save = useCrudMutation(tasklineMutations.updateTask(), {
		invalidate: [tasklineKeys.user(userId)],
		optimistic: ({ title, description }: UpdateTaskInput) =>
			rows.change(
				task.id,
				(row) => {
					row.title = title;
				},
				(row) => {
					row.description = description;
				},
			),
		onFailure,
	});
	return (values: Pick<UpdateTaskInput, "title" | "description">) =>
		save.mutate({ ws, ref: task.ref, version: task.version, ...values });
}

/**
 * The task to the trash and back (decision 0324). Trashing shows at once with Undo, instead
 * of a confirm: the task (and the subtasks that go with it) leaves the views, `onTrashed`
 * closes the sheet or leaves the page, and the write is sent when the Undo window ends.
 * Restoring shows at once too; both are safe to send again (the server finds the task
 * already where it was sent).
 */
export function useTaskTrash(userId: string, ws: string, projectKey: string, task: TaskDetail, onTrashed: () => void) {
	const tasks = useCrudCollection(taskDetailRows(userId, ws));
	const rows = useTaskRows(userId, ws, projectKey);
	const invalidate = [tasklineKeys.user(userId)];
	const onFailure = (error: Error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) });
	const trash = useCrudMutation(tasklineMutations.trashTask(), {
		invalidate,
		optimistic: () => {
			updateRows(tasks, [task.id], (row) => {
				row.deletedAt = new Date().toISOString();
			});
			rows.leave([task.id, ...task.subtasks.map((subtask) => subtask.id)]);
		},
		onChange: onTrashed,
		undo: () => m.taskline_trashed({ task: task.ref }),
		onFailure,
	});
	const restore = useCrudMutation(tasklineMutations.restoreTask(), {
		invalidate,
		optimistic: () =>
			updateRows(tasks, [task.id], (row) => {
				row.deletedAt = null;
			}),
		onFailure,
	});
	return {
		trash: () => trash.mutate({ ws, ref: task.ref }),
		restore: () => restore.mutate({ ws, ref: task.ref }),
	};
}

/**
 * A subtask added from the panel (decision 0324): it shows at once in the task's list with
 * the client's id, in the status the server will give it (the first unstarted one), and
 * has its reference when the server has numbered it.
 */
export function useSubtaskCreate(userId: string, ws: string, project: ProjectTasks, task: TaskDetail) {
	const tasks = useCrudCollection(taskDetailRows(userId, ws));
	const status = project.statuses.find((each) => each.category === "unstarted") ?? project.statuses[0] ?? null;
	const create = useCrudMutation(tasklineMutations.createSubtask(), {
		invalidate: [tasklineKeys.user(userId)],
		optimistic: ({ id, title, statusId }) => {
			if (!id || !statusId) return;
			updateRows(tasks, [task.id], (row) => {
				row.subtasks.push({
					...draftTask({ id, key: project.project.key, title, statusId, position: DRAFT_RANK }),
					parentId: task.id,
				});
			});
		},
		onFailure: (error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) }),
	});
	return (title: string) => {
		if (!status) return;
		create.mutate({ ws, key: project.project.key, id: newId(), title, statusId: status.id, parentId: task.id });
	};
}

/**
 * Watching the task or not (decision 0324): the button and the count change at once (the
 * caller's own member id joins or leaves the watchers); it is last-write-wins on the server.
 */
export function useWatch(userId: string, ws: string, task: TaskDetail, memberId: string) {
	const tasks = useCrudCollection(taskDetailRows(userId, ws));
	const watch = useCrudMutation(tasklineMutations.watch(), {
		invalidate: [tasklineKeys.user(userId)],
		optimistic: ({ watching }) =>
			updateRows(tasks, [task.id], (row) => {
				row.watching = watching;
				row.watcherIds = watching
					? [...row.watcherIds.filter((id) => id !== memberId), memberId]
					: row.watcherIds.filter((id) => id !== memberId);
			}),
		onFailure: (error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) }),
	});
	return () => watch.mutate({ ws, ref: task.ref, watching: !task.watching });
}

/** A comment deleted with Undo instead of a confirm (decision 0324): it leaves the thread at once. */
export function useCommentDelete(userId: string, ws: string, task: TaskDetail) {
	const tasks = useCrudCollection(taskDetailRows(userId, ws));
	const remove = useCrudMutation(tasklineMutations.deleteComment(), {
		invalidate: [tasklineKeys.user(userId)],
		optimistic: ({ id }) =>
			updateRows(tasks, [task.id], (row) => {
				row.comments = row.comments.filter((comment) => comment.id !== id);
			}),
		undo: () => m.taskline_comment_deleted(),
		onFailure: (error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) }),
	});
	return (commentId: string) => remove.mutate({ ws, ref: task.ref, id: commentId });
}
