import { parseDuration } from "../../time/lib/duration";
import {
	type ChecklistItem,
	ESTIMATE_MAX_MINUTES,
	POINTS_MAX,
	TASK_TYPES,
	type TasklineMember,
	type TaskType,
} from "../../types";

/**
 * The task panel's field rules: what each field accepts as typed, and the lists its
 * selects offer. `undefined` from a reader means "not accepted": the field keeps its text and saves nothing.
 */

/** The task's labels with `labelId` on or off, sorted (the order the server keeps). */
export function toggledLabels(labelIds: ReadonlyArray<string>, labelId: string, on: boolean): string[] {
	return on ? [...new Set([...labelIds, labelId])].sort() : labelIds.filter((each) => each !== labelId);
}

/** Story points as typed: a whole number from 0 to `POINTS_MAX`, or null for an empty field. */
export function pointsOf(raw: string): number | null | undefined {
	const text = raw.trim();
	if (text === "") return null;
	const points = Number(text);
	return Number.isInteger(points) && points >= 0 && points <= POINTS_MAX ? points : undefined;
}

/** An estimate as typed ("4h", "1h 30m", "1:30") in minutes, or null for an empty field. */
export function estimateOf(raw: string): number | null | undefined {
	const text = raw.trim();
	if (text === "") return null;
	return parseDuration(text, ESTIMATE_MAX_MINUTES) ?? undefined;
}

/** A date field's value as it saves: `YYYY-MM-DD`, or null when cleared; a value half typed saves nothing. */
export function dateOf(value: string): string | null | undefined {
	if (value === "") return null;
	return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

/** The types the type field offers: the project's, and the task's own even when the project dropped it. */
export function typesOffered(current: TaskType, projectTypes: ReadonlyArray<TaskType>): TaskType[] {
	return TASK_TYPES.filter((type) => type === current || projectTypes.includes(type));
}

/** Who the assignee field offers: the active members, and the assignee even once deactivated. */
export function assignableMembers(members: ReadonlyArray<TasklineMember>, assigneeId: string | null): TasklineMember[] {
	return members.filter((member) => !member.deactivated || member.id === assigneeId);
}

/** The checklist with one item changed. */
export function changeItem(
	items: ReadonlyArray<ChecklistItem>,
	id: string,
	change: Partial<ChecklistItem>,
): ChecklistItem[] {
	return items.map((item) => (item.id === id ? { ...item, ...change } : item));
}
