import { describe, expect, it } from "vitest";
import type { TlProjectRow } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { assertCan, assertCanArchive, projectAccess, type WorkspaceAccess } from "@/server/taskline/access";
import { code } from "../utils/outcome";

/**
 * Taskline's access at its edges, written for the mutants Stryker left alive (Part 9 Task
 * 123a, decision 0352): what each level may do in a project, an archived project that only
 * reads (and that its lead can still restore), and the reason a write is refused.
 *
 * A caller who isn't on the team (an admin) or owns the sandbox has no member row, so
 * `projectAccess` reads nothing from the database: these calls pass none.
 */
// Never read without a member row (see above).
const noDatabase = {} as Db;

const workspace = (over: Partial<WorkspaceAccess>): WorkspaceAccess =>
	({ member: null, sandboxOwner: false, admin: null, canCreateProject: false, ...over }) as WorkspaceAccess;
const project = (archived: boolean) =>
	({ id: "p", visibility: "team", archivedAt: archived ? new Date("2026-11-01") : null }) as TlProjectRow;
const canOf = async (over: Partial<WorkspaceAccess>, archived = false) =>
	(await projectAccess(noDatabase, workspace(over), project(archived))).can;

describe("Taskline's access at its edges", () => {
	it("an admin who may only read sees the project and does nothing in it", async () => {
		expect(await canOf({ admin: "read" })).toEqual({
			view: true,
			comment: false,
			edit: false,
			manage: false,
			logTime: false,
		});
	});

	it("whoever manages does everything; on an archived project only manage is left", async () => {
		expect(await canOf({ admin: "manage" })).toEqual({
			view: true,
			comment: true,
			edit: true,
			manage: true,
			logTime: true,
		});
		expect(await canOf({ sandboxOwner: true }, true)).toEqual({
			view: true,
			comment: false,
			edit: false,
			manage: true,
			logTime: false,
		});
	});

	it("someone with no level doesn't find the project", async () => {
		expect(await code(projectAccess(noDatabase, workspace({}), project(false)))).toBe("NOT_FOUND");
	});

	it("an archived project refuses every write with its own reason, even to its lead, who can still restore it", async () => {
		const access = await projectAccess(noDatabase, workspace({ sandboxOwner: true }), project(true));
		const editing = { ...access, can: { ...access.can, edit: true } };
		expect(await code(Promise.resolve().then(() => assertCan(editing, "edit")))).toBe("FORBIDDEN");
		expect(() => assertCan(editing, "edit")).toThrow("Project archived: edit");
		expect(() => assertCanArchive(access)).not.toThrow();
	});

	it("a read-only caller is refused for their role", async () => {
		const access = await projectAccess(noDatabase, workspace({ admin: "read" }), project(false));
		expect(() => assertCan(access, "comment")).toThrow("Taskline: cannot comment");
		expect(() => assertCanArchive(access)).toThrow("Taskline: cannot manage");
	});
});
