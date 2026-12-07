import type { ProjectMemberView } from "../../types";

/** A project member as the members' collection keeps them: by their member id (decision 0325). */
export type ProjectMemberRow = ProjectMemberView & { id: string };

// One row object per answer's row, so an unchanged member keeps its identity between reads
// (the collection writes only rows that changed, src/lib/crud/collection.ts).
const memberRows = new WeakMap<ProjectMemberView, ProjectMemberRow>();

/** A project member with the id the collection keys them by (the same object for the same answer's row). */
export function memberRow(person: ProjectMemberView): ProjectMemberRow {
	let row = memberRows.get(person);
	if (!row) {
		row = { ...person, id: person.memberId };
		memberRows.set(person, row);
	}
	return row;
}
