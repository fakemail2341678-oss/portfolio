import { toast } from "sonner";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import { isoDateInstant } from "@/lib/i18n/date-only";
import { formatDate } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { tasklineMutations } from "../../queries";
import { taskDetailRows } from "../../task/collection";
import type { ProjectDetail, TaskDetail, TasklineMember, TimeEntry } from "../../types";
import type { EntryValues } from "../components/entry-form";
import { formatDuration } from "../lib/duration";

const dayLabel = (entry: Pick<TimeEntry, "onDay">) => formatDate(isoDateInstant(entry.onDay), { dateStyle: "medium" });

/**
 * A task's time entries, through the write engine over the task's row (decision 0324):
 * logging (with the client's id), changing and deleting an entry (with Undo) show at once
 * in the list and in what was logged against the estimate. A refusal (a locked day, the
 * quota) puts the entry back and says why.
 */
export function useTimeWrites(
	userId: string,
	ws: string,
	task: TaskDetail,
	me: TasklineMember | null,
	project: Pick<ProjectDetail, "id" | "key" | "name">,
) {
	const tasks = useCrudCollection(taskDetailRows(userId, ws));
	const invalidate = [tasklineKeys.user(userId)];
	const onFailure = (error: Error) => toast.error(m.taskline_rolled_back(), { description: errorMessage(error) });
	/** The task's time with `change` made to its entries, and the totals with them. */
	const entries = (change: (entries: TimeEntry[]) => TimeEntry[]) =>
		updateRows(tasks, [task.id], (row) => {
			const next = change(row.time.entries);
			const total = (list: TimeEntry[], billable: boolean) =>
				list.filter((entry) => !billable || entry.billable).reduce((sum, entry) => sum + entry.minutes, 0);
			row.time.loggedMinutes += total(next, false) - total(row.time.entries, false);
			row.time.billableMinutes += total(next, true) - total(row.time.entries, true);
			row.time.entries = next;
		});

	const log = useCrudMutation(tasklineMutations.logTime(), {
		invalidate,
		optimistic: ({ id, onDay, minutes, note, billable }) => {
			if (!id || !me) return;
			const entry: TimeEntry = {
				id,
				taskId: task.id,
				ref: task.ref,
				title: task.title,
				project,
				memberId: me.id,
				memberName: me.name,
				onDay,
				minutes,
				note: note ?? "",
				billable: billable ?? false,
				running: false,
				startedAt: null,
				canEdit: true,
				locked: false,
			};
			entries((list) => [entry, ...list]);
		},
		onFailure,
	});
	const update = useCrudMutation(tasklineMutations.updateTimeEntry(), {
		invalidate,
		optimistic: ({ id, ws: _ws, ...changes }) =>
			entries((list) =>
				list.map((entry) =>
					entry.id === id
						? {
								...entry,
								...Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)),
							}
						: entry,
				),
			),
		onFailure,
	});
	const remove = useCrudMutation(tasklineMutations.deleteTimeEntry(), {
		invalidate,
		optimistic: ({ id }) => entries((list) => list.filter((entry) => entry.id !== id)),
		undo: ({ id }) => {
			const entry = task.time.entries.find((each) => each.id === id);
			return m.crud_toast_deleted({
				label: entry ? `${formatDuration(entry.minutes)}, ${dayLabel(entry)}` : "",
			});
		},
		onFailure,
	});

	return {
		log: (values: EntryValues) => log.mutate({ ws, ref: task.ref, id: newId(), ...values }),
		update: (entry: TimeEntry, values: EntryValues) => update.mutate({ ws, id: entry.id, ...values }),
		remove: (entry: TimeEntry) => remove.mutate({ ws, id: entry.id }),
	};
}
