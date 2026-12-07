import type { HomeTodo, KharchaMe, KharchaProfile } from "../../types";

/** One of Home's to-dos with the id a collection keys rows by: its kind's letter and its subject's id. */
export type TodoRow = HomeTodo & { id: string };

/** The caller's profile as a one-row collection holds it, keyed by their person. */
export type ProfileRow = KharchaProfile & { id: string };

/** The to-do of a receipt draft, by the draft's id. */
export const receiptTodoId = (draftId: string) => `r:${draftId}`;

/** The to-do of a recurring expense made tomorrow, by its id. */
export const recurringTodoId = (recurringId: string) => `c:${recurringId}`;

/** A to-do's id: its kind's letter and its subject's id, since two kinds may name the same subject. */
export function todoId(todo: HomeTodo): string {
	switch (todo.kind) {
		case "receipt":
			return receiptTodoId(todo.draft.id);
		case "settle":
			return `s:${todo.person.id}`;
		case "budget":
			return `b:${todo.budget.id}`;
		case "recurring":
			return recurringTodoId(todo.recurring.id);
		case "duplicate":
			return `d:${todo.expense.id}`;
	}
}

const todos = new WeakMap<HomeTodo, TodoRow>();
const profiles = new WeakMap<KharchaProfile, ProfileRow>();

/**
 * A to-do of Home's answer as a collection's row (`todoRows`, decision 0329): the same row for
 * the same answer, so an unchanged to-do keeps its identity and the collection rewrites nothing.
 */
export function todoRow(todo: HomeTodo): TodoRow {
	let row = todos.get(todo);
	if (!row) {
		row = { ...todo, id: todoId(todo) };
		todos.set(todo, row);
	}
	return row;
}

/** The caller's profile out of `me` as a collection's row (`profileRows`), the same way. */
export function profileRow(me: KharchaMe): ProfileRow {
	let row = profiles.get(me.profile);
	if (!row) {
		row = { ...me.profile, id: me.person.id };
		profiles.set(me.profile, row);
	}
	return row;
}
