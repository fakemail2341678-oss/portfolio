import "@tanstack/react-start/server-only";
import { desc, eq } from "drizzle-orm";
import type { ActivityData, ActivityKind, ActivityValue, TaskActivity } from "@/features/taskline/types";
import { changedFields } from "@/lib/changed-fields";
import { tlActivity, tlProject } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";
import type { ProjectAccess } from "./access";
import { visibleProjectIds } from "./timeline/rules";

/**
 * Taskline's history (decision 0205): every app write leaves a row here, in its own
 * transaction. It is the app's record for members (a task's history, a project's
 * feed), not the admin audit log (`withAudit`), which holds admin-area writes only.
 * The actor is a member, so the name survives the account; an admin acting through
 * `taskline:manage` without a member row is recorded as `{ via: "admin" }`.
 */
export type ActivityEntry = { kind: ActivityKind; taskId?: string | null; data?: ActivityData };

export async function recordActivity(tx: Tx, access: ProjectAccess, ...entries: ActivityEntry[]): Promise<void> {
	if (entries.length === 0) return;
	const actorId = access.member?.id ?? null;
	await tx.insert(tlActivity).values(
		entries.map((entry) => ({
			workspaceId: access.workspace.id,
			projectId: access.project.id,
			taskId: entry.taskId ?? null,
			actorId,
			kind: entry.kind,
			data: actorId ? (entry.data ?? {}) : { ...entry.data, via: "admin" },
		})),
	);
}

/**
 * What Taskline did by itself (Task 56): an automation (`{ via: "automation", automation:
 * its name }`) or a repeating task's next one made by the daily job (`{ via: "repeat" }`).
 * No member acted, so `actor_id` is null.
 */
export type SystemActor = { via: "automation"; automation: string } | { via: "repeat" };

export async function recordSystemActivity(
	tx: Tx,
	scope: Pick<ProjectAccess, "workspace" | "project">,
	actor: SystemActor,
	...entries: ActivityEntry[]
): Promise<void> {
	if (entries.length === 0) return;
	await tx.insert(tlActivity).values(
		entries.map((entry) => ({
			workspaceId: scope.workspace.id,
			projectId: scope.project.id,
			taskId: entry.taskId ?? null,
			actorId: null,
			kind: entry.kind,
			data: { ...entry.data, ...actor },
		})),
	);
}

/**
 * One `task.updated` entry per field of `after` that differs from the row `before`:
 * `{ field, from, to }` (the core's `changedFields`). The fields are scalars (type, priority, ids, dates).
 */
export function fieldChanges(
	taskId: string,
	before: object,
	after: Readonly<Record<string, ActivityValue | undefined>>,
): ActivityEntry[] {
	return changedFields(before, after).map((data) => ({ kind: "task.updated" as const, taskId, data }));
}

const dto = (row: typeof tlActivity.$inferSelect): TaskActivity => ({
	id: row.id,
	kind: row.kind,
	actorId: row.actorId,
	data: row.data,
	at: row.at.toISOString(),
});

/** A task's latest `limit` history entries, oldest first (the task page's timeline). */
export async function taskActivity(db: Db, taskId: string, limit = 100): Promise<TaskActivity[]> {
	const rows = await db
		.select()
		.from(tlActivity)
		.where(eq(tlActivity.taskId, taskId))
		.orderBy(desc(tlActivity.at), desc(tlActivity.id))
		.limit(limit);
	return rows.reverse().map(dto);
}

/** The fields of a dependency entry that name the other task (decision 0354). */
const NAMING_FIELDS = new Set(["ref", "title", "projectId"]);

/** The other task's project: by the id the entry keeps (since decision 0354), else by its ref's key. */
const projectOf = (data: ActivityData, projects: ReadonlyArray<typeof tlProject.$inferSelect>) => {
	if (typeof data.projectId === "string") return projects.find((project) => project.id === data.projectId);
	const ref = typeof data.ref === "string" ? data.ref : "";
	const key = ref.slice(0, Math.max(0, ref.lastIndexOf("-")));
	return projects.find((project) => project.key === key);
};

/**
 * A history as the reader may see it (decision 0354). A dependency entry names the task
 * at its other end, which can be in another project of the workspace: when the reader
 * can't see that project (now: access changes after the entry was written), the entry
 * keeps only its relation and `hidden: true`, as the task's dependencies show only that
 * one is out of sight. An entry whose project is gone, or whose key was changed since,
 * is hidden too. Reads nothing when no entry is a dependency's.
 */
export async function hideUnseenTasks<T extends { kind: ActivityKind; data: ActivityData }>(
	db: Db,
	access: ProjectAccess,
	entries: T[],
): Promise<T[]> {
	const isDependency = (entry: T) => entry.kind.startsWith("dependency.");
	if (!entries.some(isDependency)) return entries;
	const projects = await db.select().from(tlProject).where(eq(tlProject.workspaceId, access.workspace.id));
	const named = new Set(entries.filter(isDependency).map((entry) => projectOf(entry.data, projects)));
	const visible = await visibleProjectIds(
		db,
		access,
		projects.filter((project) => named.has(project)),
	);
	return entries.map((entry) => {
		if (!isDependency(entry)) return entry;
		const project = projectOf(entry.data, projects);
		const shown = project !== undefined && visible.has(project.id);
		// The project's id never leaves; the other task's ref and title only when its project is visible.
		const dropped = (field: string) => field === "projectId" || (!shown && NAMING_FIELDS.has(field));
		const data = Object.fromEntries(Object.entries(entry.data).filter(([field]) => !dropped(field)));
		return { ...entry, data: shown ? data : { ...data, hidden: true } };
	});
}
