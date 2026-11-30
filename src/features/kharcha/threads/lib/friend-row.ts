import type { FriendView } from "../../types";

/** A friend as their page's header shows them, with the id a collection keys rows by (their person's). */
export type FriendRow = FriendView & { id: string };

const rows = new WeakMap<FriendView, FriendRow>();

/**
 * The friend of a thread's answer as a collection's row (`friendRows`, decision 0328): the same
 * row for the same answer, so an unchanged friend keeps its identity and the collection
 * rewrites nothing (as Taskline's members, 0325).
 */
export function friendRow(friend: FriendView): FriendRow {
	let row = rows.get(friend);
	if (!row) {
		row = { ...friend, id: friend.person.id };
		rows.set(friend, row);
	}
	return row;
}
