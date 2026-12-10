import "@tanstack/react-start/server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { type WorkspaceSettings, workspaceSettings } from "@/features/taskline/lib/settings";
import { type ProjectCan, type ProjectRole, SANDBOX_SEGMENT } from "@/features/taskline/types";
import { ruleError } from "@/lib/errors";
import type { SessionCaller } from "@/lib/session";
import { m } from "@/paraglide/messages";
import type { ImageStore } from "@/server/attachments/cloudinary";
import { notFound } from "@/server/db/crud";
import {
	type TlMemberRow,
	type TlProjectRow,
	type TlTaskRow,
	type TlWorkspaceRow,
	tlMember,
	tlProject,
	tlProjectMember,
	tlWorkspace,
} from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { readMemo } from "@/server/http/request-scope";

/**
 * Who may do what in Taskline (decision 0204): one resolver that every service calls
 * before anything else. A workspace or project the caller may not see is "not found"
 * (as the apps, 0187); one they may see but not change is FORBIDDEN, with a reason.
 * The table it implements is in docs/guides/taskline.md, "Access".
 */

/** The caller, as `requireTasklineUser` puts them in the context. */
export type TasklineUser = SessionCaller;

/** What a Taskline service works with. Tests pass their own. */
export type TasklineServices = {
	db: Db;
	user: TasklineUser;
	imageStore?: ImageStore | null;
	/**
	 * Sends the instant emails of notifications a write produced, after its commit
	 * (Task 50). The middleware passes the real one (`waitUntil`); tests pass their
	 * own or none, and without one nothing is emailed at once (the digest still is).
	 */
	deliver?: (notificationIds: string[]) => void;
};

export type WorkspaceAccess = {
	workspace: TlWorkspaceRow;
	settings: WorkspaceSettings;
	/** The caller's active member row; null for an admin who isn't on the team. */
	member: TlMemberRow | null;
	/** The caller's own sandbox: they lead everything in it. */
	sandboxOwner: boolean;
	/** What the caller's RBAC permissions give them in the team: `taskline:manage`, `taskline:read`, or nothing. */
	admin: "manage" | "read" | null;
	canCreateProject: boolean;
};

export type ProjectAccess = WorkspaceAccess & {
	project: TlProjectRow;
	projectRole: ProjectRole | null;
	can: ProjectCan;
};

// learn:start levels
/**
 * How much a caller may do in a project, from least to most. `contribute` (0446) creates
 * tasks and edits only the ones the caller reported or is assigned (`taskAccess`).
 */
const LEVELS = ["none", "read", "comment", "contribute", "edit", "manage"] as const;
type Level = (typeof LEVELS)[number];
const rank = (level: Level) => LEVELS.indexOf(level);
const highest = (levels: Level[]): Level =>
	levels.reduce<Level>((best, level) => (rank(level) > rank(best) ? level : best), "none");

const PROJECT_ROLE_LEVEL: Record<ProjectRole, Level> = {
	lead: "manage",
	member: "edit",
	contributor: "contribute",
	viewer: "comment",
};

const adminLevel = (permissions: ReadonlyArray<string>): WorkspaceAccess["admin"] =>
	permissions.includes("taskline:manage") ? "manage" : permissions.includes("taskline:read") ? "read" : null;
// learn:end levels

// learn:start workspace
/**
 * The workspace `ws` names (the team's slug, or `sandbox` for the caller's own), with
 * the caller's place in it. NOT_FOUND when it doesn't exist or isn't theirs to see:
 * a guest or an account not on the team (nor holding a `taskline:` permission), a
 * deactivated member, someone without a sandbox. Once per page render (readMemo): a page's
 * server functions each resolve it, and a write's request always reads it afresh (Task 124).
 */
export function resolveWorkspace(db: Db, user: TasklineUser, ws: string): Promise<WorkspaceAccess> {
	return readMemo(`taskline:workspace:${user.id}:${ws}`, () => readWorkspace(db, user, ws));
}

async function readWorkspace(db: Db, user: TasklineUser, ws: string): Promise<WorkspaceAccess> {
	// The workspace and the caller's member row come in one query (a join): every Taskline call
	// starts here, and on a far database each query is a round trip (0398).
	if (ws === SANDBOX_SEGMENT) {
		const [found] = await db
			.select({ workspace: tlWorkspace, member: tlMember })
			.from(tlWorkspace)
			.leftJoin(tlMember, and(eq(tlMember.workspaceId, tlWorkspace.id), eq(tlMember.userId, user.id)))
			.where(and(eq(tlWorkspace.kind, "sandbox"), eq(tlWorkspace.ownerId, user.id)));
		if (!found) throw notFound("Workspace");
		const { workspace, member } = found;
		return {
			workspace,
			settings: workspaceSettings.parse(workspace.settings),
			member: member ?? null,
			sandboxOwner: true,
			admin: null,
			canCreateProject: true,
		};
	}
	if (user.isGuest) throw notFound("Workspace");
	const [found] = await db
		.select({ workspace: tlWorkspace, member: tlMember })
		.from(tlWorkspace)
		.leftJoin(
			tlMember,
			and(eq(tlMember.workspaceId, tlWorkspace.id), eq(tlMember.userId, user.id), isNull(tlMember.deactivatedAt)),
		)
		.where(and(eq(tlWorkspace.kind, "team"), eq(tlWorkspace.slug, ws)));
	if (!found) throw notFound("Workspace");
	const { workspace, member } = found;
	const admin = adminLevel(user.permissions);
	if (!member && !admin) throw notFound("Workspace");
	const settings = workspaceSettings.parse(workspace.settings);
	return {
		workspace,
		settings,
		member: member ?? null,
		sandboxOwner: false,
		admin,
		canCreateProject: admin === "manage" || (settings.projectCreation === "members" && member?.role === "member"),
	};
}
// learn:end workspace

// learn:start level
/**
 * What a level allows; an archived project only reads. `manage` stays true there so its
 * lead reaches the settings and can restore it; `assertCan` refuses everything else.
 */
const canAt = (level: Level, archived: boolean): ProjectCan => ({
	view: rank(level) >= rank("read"),
	comment: !archived && rank(level) >= rank("comment"),
	contribute: !archived && rank(level) >= rank("contribute"),
	edit: !archived && rank(level) >= rank("edit"),
	manage: rank(level) >= rank("manage"),
	// Time is the person's own record, not a change to the task: a contributor logs on any task (0446).
	logTime: !archived && rank(level) >= rank("contribute"),
});

/** The caller's level in a project of a workspace they resolved (the table in the guide). */
export function projectLevel(
	access: Pick<WorkspaceAccess, "sandboxOwner" | "admin"> & { member: Pick<TlMemberRow, "role"> | null },
	project: Pick<TlProjectRow, "visibility">,
	projectRole: ProjectRole | null,
): Level {
	const levels: Level[] = [];
	if (access.sandboxOwner || access.admin === "manage") levels.push("manage");
	if (access.admin === "read") levels.push("read");
	if (projectRole) levels.push(PROJECT_ROLE_LEVEL[projectRole]);
	if (project.visibility === "team" && access.member) levels.push(access.member.role === "member" ? "edit" : "comment");
	return highest(levels);
}
// learn:end level

/**
 * The project `key` of workspace `ws`, with what the caller may do in it; NOT_FOUND unless they
 * may see it. Once per page render, as resolveWorkspace.
 */
export function resolveProject(db: Db, user: TasklineUser, ws: string, key: string): Promise<ProjectAccess> {
	return readMemo(`taskline:project:${user.id}:${ws}:${key}`, () => readProject(db, user, ws, key));
}

async function readProject(db: Db, user: TasklineUser, ws: string, key: string): Promise<ProjectAccess> {
	const access = await resolveWorkspace(db, user, ws);
	// The project and the caller's role on it in one query (a join), as the workspace above.
	const memberId = access.member?.id ?? null;
	const [found] = await db
		.select({ project: tlProject, role: tlProjectMember.role })
		.from(tlProject)
		.leftJoin(
			tlProjectMember,
			and(
				eq(tlProjectMember.projectId, tlProject.id),
				memberId === null ? sql`false` : eq(tlProjectMember.memberId, memberId),
			),
		)
		.where(and(eq(tlProject.workspaceId, access.workspace.id), eq(tlProject.key, key)));
	if (!found) throw notFound("Project");
	return accessAt(access, found.project, found.role ?? null);
}

/** `resolveProject` for a project row already read in the caller's workspace. */
export async function projectAccess(db: Db, access: WorkspaceAccess, project: TlProjectRow): Promise<ProjectAccess> {
	let projectRole: ProjectRole | null = null;
	if (access.member) {
		const [row] = await db
			.select({ role: tlProjectMember.role })
			.from(tlProjectMember)
			.where(and(eq(tlProjectMember.projectId, project.id), eq(tlProjectMember.memberId, access.member.id)));
		projectRole = row?.role ?? null;
	}
	return accessAt(access, project, projectRole);
}

/** The caller's rights on a project, from their workspace access and their role on it. */
function accessAt(access: WorkspaceAccess, project: TlProjectRow, projectRole: ProjectRole | null): ProjectAccess {
	const level = projectLevel(access, project, projectRole);
	if (level === "none") throw notFound("Project");
	return { ...access, project, projectRole, can: canAt(level, project.archivedAt !== null) };
}

// learn:start task
/**
 * The caller's rights on one task of a project (0446): a contributor may edit the tasks they
 * reported or are assigned, as a member may every task. `resolveTask` answers with it, so every
 * task service checks the task, not the project.
 */
export function taskAccess(access: ProjectAccess, task: Pick<TlTaskRow, "reporterId" | "assigneeId">): ProjectAccess {
	if (access.can.edit || !access.can.contribute || !access.member) return access;
	const me = access.member.id;
	if (task.reporterId !== me && task.assigneeId !== me) return access;
	return { ...access, can: { ...access.can, edit: true } };
}

/**
 * Refuses what the caller may see but not do: FORBIDDEN, with why (an archived
 * project, a read-only role, or a contributor's task that isn't theirs).
 */
export function assertCan(access: ProjectAccess, action: Exclude<keyof ProjectCan, "view">): void {
	if (access.project.archivedAt) {
		throw ruleError("FORBIDDEN", `Project archived: ${action}`, m.taskline_error_archived());
	}
	if (access.can[action]) return;
	const reason =
		action === "edit" && access.can.contribute ? m.taskline_error_not_your_task() : m.taskline_error_read_only();
	throw ruleError("FORBIDDEN", `Taskline: cannot ${action}`, reason);
}

/** Archiving or restoring: the one change `manage` still allows on an archived project. */
export function assertCanArchive(access: ProjectAccess): void {
	if (!access.can.manage) throw ruleError("FORBIDDEN", "Taskline: cannot manage", m.taskline_error_read_only());
}
// learn:end task
