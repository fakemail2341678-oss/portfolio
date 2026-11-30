import { toast } from "sonner";
import { deletedMessage, useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { m } from "@/paraglide/messages";
import { projectTaskRows } from "../../board/collection";
import { tasklineKeys } from "../../keys";
import { tasklineMutations } from "../../queries";
import type { SprintSummary } from "../../types";
import { projectSprintRows } from "../collection";

/** What the sprint dialog asks for. */
export type SprintValues = { name: string; goal: string; startOn: string; endOn: string };

/** A plan or an edit the server refused: the dialog opens again with what was typed and why. */
export type RefusedSprint = { sprint: SprintSummary | null; returned: RefusedSave<SprintValues> };

/**
 * The backlog's sprint writes, through the write engine over the project's sprints
 * (decision 0324): planning one (with the client's id), editing it, starting it and
 * deleting it (with Undo; its tasks go back to the backlog) show at once. A refused plan
 * or edit opens the dialog again (`onRefused`); a refused start or delete puts the sprint
 * back and says why. Completing a sprint waits for the server (it can't be undone).
 */
export function useSprintWrites(
	userId: string,
	ws: string,
	key: string,
	today: string,
	onRefused: (refused: RefusedSprint) => void,
) {
	const sprints = useCrudCollection(projectSprintRows(userId, ws, key));
	const tasks = useCrudCollection(projectTaskRows(userId, ws, key));
	const invalidate = [tasklineKeys.user(userId)];
	const onFailure = (error: Error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) });

	const create = useCrudMutation(tasklineMutations.createSprint(), {
		invalidate,
		optimistic: ({ id, name, goal, startOn, endOn }) => {
			if (!id) return;
			insertRows(sprints, [
				{
					id,
					name,
					goal: goal ?? "",
					state: "planned",
					startOn,
					endOn,
					startedAt: null,
					completedAt: null,
					committed: null,
					completed: null,
				},
			]);
		},
		onFailure: (error, { name, goal, startOn, endOn }) =>
			onRefused({ sprint: null, returned: { values: { name, goal: goal ?? "", startOn, endOn }, error } }),
	});
	const update = useCrudMutation(tasklineMutations.updateSprint(), {
		invalidate,
		optimistic: ({ id, name, goal, startOn, endOn }) =>
			updateRows(sprints, [id], (row) => {
				if (name !== undefined) row.name = name;
				if (goal !== undefined) row.goal = goal;
				if (startOn !== undefined) row.startOn = startOn;
				if (endOn !== undefined) row.endOn = endOn;
			}),
		onFailure: (error, { id, name, goal, startOn, endOn }) => {
			const sprint = sprints.get(id) ?? null;
			onRefused({
				sprint,
				returned: {
					values: {
						name: name ?? sprint?.name ?? "",
						goal: goal ?? sprint?.goal ?? "",
						startOn: startOn ?? sprint?.startOn ?? today,
						endOn: endOn ?? sprint?.endOn ?? today,
					},
					error,
				},
			});
		},
	});
	const start = useCrudMutation(tasklineMutations.startSprint(), {
		invalidate,
		// As the server starts it: today, if it was planned to start later.
		optimistic: ({ id }) =>
			updateRows(sprints, [id], (row) => {
				row.state = "active";
				row.startedAt = new Date().toISOString();
				if (row.startOn > today) row.startOn = today;
				if (row.endOn < row.startOn) row.endOn = row.startOn;
			}),
		onFailure,
	});
	const remove = useCrudMutation(tasklineMutations.deleteSprint(), {
		invalidate,
		optimistic: ({ id }) => {
			deleteRows(sprints, [id]);
			const planned = tasks.toArray.filter((task) => task.sprintId === id).map((task) => task.id);
			updateRows(tasks, planned, (task) => {
				task.sprintId = null;
			});
		},
		undo: ({ id }) => deletedMessage(sprints, [id], (sprint) => sprint.name),
		onFailure,
	});

	return {
		/** A new sprint: shows at once in its place; the dialog has closed. */
		create: (values: SprintValues) => create.mutate({ ws, key, id: newId(), ...values }),
		/** An edit (an active sprint keeps the day it started). */
		update: (sprint: SprintSummary, values: SprintValues) =>
			update.mutate({
				ws,
				key,
				id: sprint.id,
				name: values.name,
				goal: values.goal,
				...(sprint.state === "active" ? {} : { startOn: values.startOn }),
				endOn: values.endOn,
			}),
		start: (sprint: SprintSummary) => start.mutate({ ws, key, id: sprint.id }),
		remove: (sprint: SprintSummary) => remove.mutate({ ws, key, id: sprint.id }),
	};
}
