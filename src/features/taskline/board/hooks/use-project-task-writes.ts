import { toast } from "sonner";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { applyFieldPatch } from "../../lib/fields";
import { tasklineMutations } from "../../queries";
import type { CreateTaskInput, PatchTaskInput } from "../../schema";
import type { TaskPriority, TaskSummary } from "../../types";
import { projectTaskRows } from "../collection";
import { draftTask } from "../lib/draft";

/** A task a view adds: where it goes, and the lane it was added in. */
export type NewTask = Pick<TaskSummary, "title" | "statusId" | "position"> & {
	priority?: TaskPriority;
	assigneeId?: string | null;
	sprintId?: string | null;
};

/**
 * Every write of the project's views (the board, the calendar, the timeline and the
 * backlog), through the write engine over the project's tasks (decision 0324): a move, a
 * new date, a backlog drop, an estimate and a new task show at once on every view, each
 * task's writes go one at a time, and a lost answer is tried again (a move, a field and a
 * rank are last-write-wins; a new task sends its own id). A refusal puts the task back and
 * says why. A task still being created has no reference yet, so it can't be changed until
 * the server has numbered it.
 */
export function useProjectTaskWrites(userId: string, ws: string, key: string) {
	const tasks = useCrudCollection(projectTaskRows(userId, ws, key));
	const invalidate = [tasklineKeys.user(userId)];
	const onFailure = (error: Error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) });
	/** The row of the task a write names: every write sends the task's reference. */
	const rowOf = (ref: string) => tasks.toArray.filter((row) => row.ref === ref).map((row) => row.id);

	const move = useCrudMutation(tasklineMutations.moveTask(), {
		invalidate,
		optimistic: ({ ref, statusId, position }) =>
			updateRows(tasks, rowOf(ref), (row) => {
				row.statusId = statusId;
				row.position = position;
			}),
		onFailure,
	});
	const reorder = useCrudMutation(tasklineMutations.reorderTask(), {
		invalidate,
		optimistic: ({ ref, sprintId, rank }) =>
			updateRows(tasks, rowOf(ref), (row) => {
				row.sprintId = sprintId;
				row.rank = rank;
			}),
		onFailure,
	});
	const patch = useCrudMutation(tasklineMutations.patchTask(), {
		invalidate,
		optimistic: ({ ws: _ws, ref, fields, ...changes }: PatchTaskInput) =>
			updateRows(tasks, rowOf(ref), (row) => {
				Object.assign(row, changes);
				if (fields) row.fields = applyFieldPatch(row.fields, fields);
			}),
		onFailure,
	});
	const create = useCrudMutation(tasklineMutations.createTask(), {
		invalidate,
		optimistic: ({ id, title, statusId, position, priority, assigneeId, sprintId }: CreateTaskInput) => {
			// The views always say where it goes (`create` below); the server places one that doesn't.
			if (!id || !statusId || !position) return;
			insertRows(tasks, [
				draftTask({
					id,
					key,
					title,
					statusId,
					position,
					...(priority === undefined ? {} : { priority: priority as TaskPriority }),
					...(assigneeId === undefined ? {} : { assigneeId }),
					...(sprintId === undefined ? {} : { sprintId }),
				}),
			]);
		},
		onFailure,
	});
	const numbered = (task: TaskSummary) => task.number > 0;

	return {
		/** Into another status or place on the board. */
		move: (task: TaskSummary, statusId: string, position: string) => {
			if (numbered(task)) move.mutate({ ws, ref: task.ref, statusId, position });
		},
		/** Into a sprint (or the backlog) at a rank. */
		reorder: (task: TaskSummary, sprintId: string | null, rank: string) => {
			if (numbered(task)) reorder.mutate({ ws, ref: task.ref, sprintId, rank });
		},
		/** One or more of its single fields (dates, estimates, points). */
		patch: (task: TaskSummary, changes: Omit<PatchTaskInput, "ws" | "ref">) => {
			if (numbered(task)) patch.mutate({ ws, ref: task.ref, ...changes });
		},
		/** A new task with the client's id, shown at once where it was added. */
		create: (values: NewTask) => create.mutate({ ws, key, id: newId(), ...values }),
	};
}
