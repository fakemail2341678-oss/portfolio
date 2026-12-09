import { describe, expect, it } from "vitest";
import { FORM_ERROR_KEY, isAppError } from "@/lib/errors";
import { m } from "@/paraglide/messages";
import type { TlProjectRow } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import {
	assertCan,
	assertCanArchive,
	type ProjectAccess,
	projectAccess,
	taskAccess,
	type WorkspaceAccess,
} from "@/server/taskline/access";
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
			contribute: false,
			edit: false,
			manage: false,
			logTime: false,
		});
	});

	it("whoever manages does everything; on an archived project only manage is left", async () => {
		expect(await canOf({ admin: "manage" })).toEqual({
			view: true,
			comment: true,
			contribute: true,
			edit: true,
			manage: true,
			logTime: true,
		});
		expect(await canOf({ sandboxOwner: true }, true)).toEqual({
			view: true,
			comment: false,
			contribute: false,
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

describe("Taskline's contributor (0446)", () => {
	const contributor = {
		member: { id: "me" },
		can: { view: true, comment: true, contribute: true, edit: false, manage: false, logTime: true },
		project: { archivedAt: null },
	} as unknown as ProjectAccess;
	const task = (reporterId: string | null, assigneeId: string | null) => ({ reporterId, assigneeId });
	const reasonOf = (access: ProjectAccess) => {
		try {
			assertCan(access, "edit");
		} catch (error) {
			if (isAppError(error)) return error.fieldErrors?.[FORM_ERROR_KEY]?.[0];
			throw error;
		}
		return null;
	};

	it("edits a task they reported or are assigned, and no other", () => {
		expect(taskAccess(contributor, task("me", null)).can.edit).toBe(true);
		expect(taskAccess(contributor, task(null, "me")).can.edit).toBe(true);
		expect(taskAccess(contributor, task("someone", "else")).can.edit).toBe(false);
		expect(taskAccess(contributor, task(null, null)).can.manage).toBe(false);
	});

	it("is refused another's task with its own reason; a viewer keeps the read-only one", () => {
		expect(reasonOf(taskAccess(contributor, task("someone", null)))).toBe(m.taskline_error_not_your_task());
		expect(reasonOf(taskAccess(contributor, task("me", null)))).toBeNull();
		const viewer = { ...contributor, can: { ...contributor.can, contribute: false } };
		expect(reasonOf(taskAccess(viewer, task("me", null)))).toBe(m.taskline_error_read_only());
	});

	it("leaves a member's and a reader's rights as they are", () => {
		const member = { ...contributor, can: { ...contributor.can, edit: true } };
		expect(taskAccess(member, task(null, null))).toBe(member);
		const noMember = { ...contributor, member: null };
		expect(taskAccess(noMember, task(null, null)).can.edit).toBe(false);
	});
});
