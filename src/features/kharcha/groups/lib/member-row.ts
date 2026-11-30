import type { GroupMemberView } from "../../types";

/** A group's member as the settings tab lists them, with the id a collection keys rows by (their person's). */
export type MemberRow = GroupMemberView & { id: string };

const rows = new WeakMap<GroupMemberView, MemberRow>();

/**
 * A member of a group's answer as a collection's row (`groupMemberRows`, decision 0329): the same
 * row for the same answer, so an unchanged member keeps its identity and the collection rewrites
 * nothing (as Taskline's members, 0325, and Kharcha's friends, 0328).
 */
export function memberRow(member: GroupMemberView): MemberRow {
	let row = rows.get(member);
	if (!row) {
		row = { ...member, id: member.person.id };
		rows.set(member, row);
	}
	return row;
}
