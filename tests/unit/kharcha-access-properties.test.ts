import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import type { KhGroupMemberRow, KhGroupRow } from "@/server/db/schema";
import { assertGroupCan, assertSourceCan, type GroupAccess, trashRepeat } from "@/server/kharcha/access";

/**
 * Property tests of Kharcha's access rules (Part 9 Task 123, decision 0351): what a group's member
 * may do and what an expense or payment refuses, over every combination of a member's state, the
 * parts of the resolvers that need no database.
 */

const groupAccess = fc.record({ current: fc.boolean(), archived: fc.boolean(), owner: fc.boolean() }).map(
	({ current, archived, owner }): GroupAccess => ({
		group: { archivedAt: archived ? new Date() : null } as KhGroupRow,
		member: { leftAt: current ? null : new Date(), role: owner ? "owner" : "member" } as KhGroupMemberRow,
		current,
		can: { edit: current && !archived, manage: current && owner },
	}),
);

/** The refusal `run` threw (always an AppError), or null when it let the action through. */
const refusal = (run: () => void): AppError | null => {
	try {
		run();
		return null;
	} catch (error) {
		if (error instanceof AppError) return error;
		throw error;
	}
};

describe("Kharcha: what a member may do", () => {
	it("a group refuses exactly what its access says no to, always as FORBIDDEN", () => {
		fc.assert(
			fc.property(groupAccess, fc.constantFrom<"edit" | "manage">("edit", "manage"), (access, action) => {
				const error = refusal(() => assertGroupCan(access, action));
				expect(error === null).toBe(access.current && access.can[action]);
				if (error) expect(error.code).toBe("FORBIDDEN");
			}),
		);
	});

	it("an expense refuses exactly what its access says no to, and a repeat is one it may act on", () => {
		const action = fc.constantFrom<"edit" | "delete" | "restore">("edit", "delete", "restore");
		fc.assert(
			fc.property(
				fc.option(groupAccess),
				fc.boolean(),
				fc.boolean(),
				fc.boolean(),
				action,
				(group, editable, deleted, held, verb) => {
					const can = { edit: editable && !deleted, delete: editable && !deleted, restore: editable && deleted };
					// `held` (a payer-only group, Task 36) only changes why: the refusal follows `can`.
					const access = { group, can, held };
					const error = refusal(() => assertSourceCan(access, verb));
					expect(error === null).toBe(can[verb]);
					if (error) expect(error.code).toBe("FORBIDDEN");
					// A trash sent again finds the row trashed: a repeat only if the caller could restore it.
					expect(trashRepeat(access, deleted)).toBe(deleted ? can.restore : can.delete);
				},
			),
		);
	});
});
