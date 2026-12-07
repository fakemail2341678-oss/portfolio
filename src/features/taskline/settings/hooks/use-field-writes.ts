import { toast } from "sonner";
import { deletedMessage, useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import { m } from "@/paraglide/messages";
import { endPosition } from "../../board/lib/moves";
import type { FieldEditing, FieldWrites } from "../../custom-fields/components/fields-editor";
import { tasklineKeys } from "../../keys";
import type { FieldDefinition } from "../../lib/fields";
import { tasklineMutations } from "../../queries";
import type { UpdateFieldInput } from "../../schema";
import { isChoiceType, type TaskField } from "../../types";
import { projectFieldRows } from "../collection";

/** A field as its dialog had it, with a refused edit's changes on top. */
const definitionOf = (field: TaskField, changes: UpdateFieldInput): FieldDefinition =>
	({
		name: changes.name ?? field.name,
		type: field.type,
		required: changes.required ?? field.required,
		...(isChoiceType(field.type) ? { options: changes.options ?? field.options } : {}),
	}) as FieldDefinition;

/**
 * A project's own custom fields' writes (its lead's settings), through the write engine over
 * the project's fields (decision 0325): a new field (with the client's id, at the end), an edit,
 * an archive, a move and a delete (with Undo) show at once. A refused save from the dialog
 * opens it again with what was typed (`onRefused`); anything else refused is put back and said.
 */
export function useFieldWrites(
	userId: string,
	ws: string,
	key: string,
	projectId: string,
	onRefused: (editing: FieldEditing) => void,
): FieldWrites {
	const rows = useCrudCollection(projectFieldRows(userId, ws, key));
	const invalidate = [tasklineKeys.user(userId)];
	const create = useCrudMutation(tasklineMutations.createField(), {
		invalidate,
		optimistic: ({ id, field }) => {
			if (!id) return;
			const own = rows.toArray.filter((each) => each.projectId !== null);
			insertRows(rows, [
				{
					id,
					projectId,
					name: field.name,
					type: field.type,
					options: "options" in field ? field.options : [],
					required: field.required,
					position: endPosition(own),
					archived: false,
				},
			]);
		},
		onFailure: (error, { field }) => onRefused({ field: null, returned: { values: field, error } }),
	});
	const update = useCrudMutation(tasklineMutations.updateField(), {
		invalidate,
		optimistic: ({ id, name, required, options, archived, position }) =>
			updateRows(rows, [id], (row) => {
				if (name !== undefined) row.name = name;
				if (required !== undefined) row.required = required;
				if (options !== undefined) row.options = options;
				if (archived !== undefined) row.archived = archived;
				if (position !== undefined) row.position = position;
			}),
		onFailure: (error, changes) => {
			const field = rows.get(changes.id);
			// A refused edit from the dialog opens it again; a refused archive or move is said.
			if (changes.name !== undefined && field) {
				onRefused({ field, returned: { values: definitionOf(field, changes), error } });
			} else {
				toast.error(m.common_toast_failed(), { description: errorMessage(error) });
			}
		},
	});
	const remove = useCrudMutation(tasklineMutations.deleteField(), {
		invalidate,
		optimistic: ({ id }) => deleteRows(rows, [id]),
		undo: ({ id }) => deletedMessage(rows, [id], (field) => field.name),
	});
	return {
		create: async (field) => create.mutate({ ws, key, id: newId(), field }),
		update: async (changes) => update.mutate({ ws, key, ...changes }),
		remove: async (id) => remove.mutate({ ws, key, id }),
		shows: true,
	};
}
