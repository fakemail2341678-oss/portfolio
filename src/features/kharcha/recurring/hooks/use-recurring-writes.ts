import { useSuspenseQuery } from "@tanstack/react-query";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { deleteRows, updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { recurringName } from "../../budgets/labels";
import { todoRows } from "../../home/collection";
import { recurringTodoId } from "../../home/lib/home-rows";
import { kharchaKeys } from "../../keys";
import { kharchaMeQueryOptions, kharchaMutations } from "../../queries";
import type { RecurringView } from "../../types";
import { recurringRows } from "../collection";
import { afterSkip, beforeEnd, type Cadence, firstOnOrAfter } from "../lib/cadence";

const cadenceOf = (row: RecurringView): Cadence => ({ unit: row.unit, every: row.every });

/**
 * The caller's recurring expenses' writes on the write engine (decision 0329), from Settings →
 * Recurring and Home's to-do: each shows at once where it is listed. A skip moves the next day
 * as the server counts it (`afterSkip`) and takes the to-do off Home; it names the day it skips,
 * so sent again it skips nothing more. A pause stops it (and its to-do), a resume carries on from
 * the next one after today. A delete leaves with Undo, in place of a confirm.
 */
export function useRecurringWrites(userId: string) {
	// The shell's loader read it.
	const { data: me } = useSuspenseQuery(kharchaMeQueryOptions(userId));
	const rows = useCrudCollection(recurringRows(userId));
	const todos = useCrudCollection(todoRows(userId));
	const invalidate = [kharchaKeys.user(userId)];
	const skip = useCrudMutation(kharchaMutations.skipRecurring(), {
		invalidate,
		optimistic: ({ recurringId, nextOn }) => {
			updateRows(rows, [recurringId], (row) => {
				if (row.nextOn !== nextOn) return;
				row.nextOn = afterSkip(row.startsOn, cadenceOf(row), row.nextOn);
				row.ended = !beforeEnd(row.nextOn, row.endsOn);
			});
			deleteRows(todos, [recurringTodoId(recurringId)]);
		},
	});
	const pause = useCrudMutation(kharchaMutations.pauseRecurring(), {
		invalidate,
		optimistic: ({ recurringId, paused }) => {
			updateRows(rows, [recurringId], (row) => {
				row.paused = paused;
				if (paused) return;
				row.problem = null;
				// Nothing missed while paused is made: the first one from today, or the one it waited at.
				const fromToday = firstOnOrAfter(row.startsOn, cadenceOf(row), me.today).on;
				if (fromToday > row.nextOn) row.nextOn = fromToday;
				row.ended = !beforeEnd(row.nextOn, row.endsOn);
			});
			if (paused) deleteRows(todos, [recurringTodoId(recurringId)]);
		},
	});
	const remove = useCrudMutation(kharchaMutations.deleteRecurring(), {
		invalidate,
		optimistic: (recurringId) => {
			deleteRows(rows, [recurringId]);
			deleteRows(todos, [recurringTodoId(recurringId)]);
		},
		undo: (recurringId) => {
			const row = rows.get(recurringId);
			return m.kharcha_recurring_deleted({ name: row ? recurringName(row) : m.kharcha_untitled() });
		},
	});
	return { skip, pause, remove };
}
