import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { deleteRows, updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { kharchaMutations } from "../../queries";
import { categoryRows, methodRows, ruleRows, tagRows } from "../collection";

/**
 * The caller's lists' writes from Settings on the write engine (decision 0329): a new order
 * shows at once, numbered as the server numbers it (0 up), and a deleted category, tag,
 * method or rule leaves at once with Undo, in place of a confirm. The dialogs that add and
 * edit items answer with the lists, which the collections follow.
 */
export function useListWrites(userId: string) {
	const categories = useCrudCollection(categoryRows(userId));
	const tags = useCrudCollection(tagRows(userId));
	const methods = useCrudCollection(methodRows(userId));
	const rules = useCrudCollection(ruleRows(userId));
	const invalidate = [kharchaKeys.user(userId)];
	const reorder = useCrudMutation(kharchaMutations.reorderList(), {
		invalidate,
		optimistic: ({ list, ids }) => {
			const place = (row: { id: string; position: number }) => {
				row.position = ids.indexOf(row.id);
			};
			if (list === "categories") updateRows(categories, ids, place);
			else if (list === "methods") updateRows(methods, ids, place);
			else updateRows(rules, ids, place);
		},
	});
	const remove = useCrudMutation(kharchaMutations.deleteListItem(), {
		invalidate,
		optimistic: ({ list, id }) => {
			if (list === "categories") deleteRows(categories, [id]);
			else if (list === "tags") deleteRows(tags, [id]);
			else if (list === "methods") deleteRows(methods, [id]);
			else deleteRows(rules, [id]);
		},
		undo: ({ label }) => m.crud_toast_deleted({ label }),
	});
	return { categories, tags, methods, rules, reorder, remove };
}
