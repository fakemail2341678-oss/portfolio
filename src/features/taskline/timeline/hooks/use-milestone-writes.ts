import { toast } from "sonner";
import { deletedMessage, useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { generateKeyBetween } from "@/lib/fractional-index";
import { m } from "@/paraglide/messages";
import { projectTaskRows } from "../../board/collection";
import { tasklineKeys } from "../../keys";
import { tasklineMutations } from "../../queries";
import type { Milestone } from "../../types";
import { projectMilestoneRows } from "../collection";

/** What the milestone dialog asks for (no day: ""). */
export type MilestoneValues = { name: string; dueOn: string; description: string };

/** An add or an edit the server refused: the dialog opens again with what was typed and why. */
export type RefusedMilestone = { milestone: Milestone | null; returned: RefusedSave<MilestoneValues> };

/**
 * The milestones page's writes, through the write engine over the project's milestones
 * (decision 0324): adding one (with the client's id, at the end), editing, completing,
 * reordering and deleting it (with Undo; its tasks keep going without it) show at once.
 * A refused add or edit opens the dialog again (`onRefused`); anything else refused is put
 * back and said.
 */
export function useMilestoneWrites(
	userId: string,
	ws: string,
	key: string,
	onRefused: (refused: RefusedMilestone) => void,
) {
	const milestones = useCrudCollection(projectMilestoneRows(userId, ws, key));
	const tasks = useCrudCollection(projectTaskRows(userId, ws, key));
	const invalidate = [tasklineKeys.user(userId)];
	const onFailure = (error: Error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) });
	const valuesOf = (fields: { name?: string; dueOn?: string | null; description?: string }, was?: Milestone) => ({
		name: fields.name ?? was?.name ?? "",
		dueOn: (fields.dueOn === undefined ? was?.dueOn : fields.dueOn) ?? "",
		description: fields.description ?? was?.description ?? "",
	});

	const create = useCrudMutation(tasklineMutations.createMilestone(), {
		invalidate,
		optimistic: ({ id, name, description, dueOn }) => {
			if (!id) return;
			// At the end, as the server puts it.
			const last =
				milestones.toArray
					.map((each) => each.position)
					.sort()
					.at(-1) ?? null;
			insertRows(milestones, [
				{
					id,
					name,
					description: description ?? "",
					dueOn: dueOn ?? null,
					completedAt: null,
					position: generateKeyBetween(last, null),
				},
			]);
		},
		onFailure: (error, fields) => onRefused({ milestone: null, returned: { values: valuesOf(fields), error } }),
	});
	const save = useCrudMutation(tasklineMutations.updateMilestone(), {
		invalidate,
		optimistic: ({ id, name, description, dueOn, position, completed }) =>
			updateRows(milestones, [id], (row) => {
				if (name !== undefined) row.name = name;
				if (description !== undefined) row.description = description;
				if (dueOn !== undefined) row.dueOn = dueOn;
				if (position !== undefined) row.position = position;
				if (completed !== undefined) row.completedAt = completed ? new Date().toISOString() : null;
			}),
		onFailure: (error, fields) => {
			const milestone = milestones.get(fields.id) ?? null;
			// A refused edit from the dialog opens it again; a refused toggle or move is said.
			if (fields.name !== undefined && milestone) {
				onRefused({ milestone, returned: { values: valuesOf(fields, milestone), error } });
			} else {
				onFailure(error);
			}
		},
	});
	const remove = useCrudMutation(tasklineMutations.deleteMilestone(), {
		invalidate,
		optimistic: ({ id }) => {
			deleteRows(milestones, [id]);
			const toward = tasks.toArray.filter((task) => task.milestoneId === id).map((task) => task.id);
			updateRows(tasks, toward, (task) => {
				task.milestoneId = null;
			});
		},
		undo: ({ id }) => deletedMessage(milestones, [id], (milestone) => milestone.name),
		onFailure,
	});

	const fieldsOf = (values: MilestoneValues) => ({
		name: values.name,
		description: values.description,
		dueOn: values.dueOn || null,
	});
	return {
		create: (values: MilestoneValues) => create.mutate({ ws, key, id: newId(), ...fieldsOf(values) }),
		update: (milestone: Milestone, values: MilestoneValues) =>
			save.mutate({ ws, key, id: milestone.id, ...fieldsOf(values) }),
		/** Complete or reopen it. */
		complete: (milestone: Milestone, completed: boolean) => save.mutate({ ws, key, id: milestone.id, completed }),
		/** To a new place in the order (an order key between its new neighbours). */
		place: (milestone: Milestone, position: string) => save.mutate({ ws, key, id: milestone.id, position }),
		remove: (milestone: Milestone) => remove.mutate({ ws, key, id: milestone.id }),
	};
}
