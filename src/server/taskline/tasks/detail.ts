import "@tanstack/react-start/server-only";
import type { TaskDetail, TaskSummary } from "@/features/taskline/types";
import { aiConfigured } from "@/server/ai/client";
import type { ImageStore } from "@/server/attachments/cloudinary";
import type { TlTaskRow } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { sanitizeRichText } from "@/server/rich-text/sanitize";
import { type ProjectAccess, type TasklineServices, taskAccess } from "../access";
import { hideUnseenTasks, taskActivity } from "../activity";
import * as collab from "../collab/repository";
import { taskTime } from "../time/rules";
import { taskDependencies } from "../timeline/rules";
import * as repo from "./repository";

/** A task's summary read again (a write's answer): its labels and blocker in two more queries. */
export const summaryOf = async (db: Db, access: ProjectAccess, row: TlTaskRow): Promise<TaskSummary> =>
	(await repo.summaries(db, [row], access.project.key))[0] as TaskSummary;

/** A task as its page shows it: the fields, subtasks, history, and (Task 50) the conversation, files and watchers. */
export async function taskDetail(
	db: Db,
	access: ProjectAccess,
	row: TlTaskRow,
	{
		imageStore: store,
		user,
		summary: read,
	}: {
		imageStore: ImageStore | null | undefined;
		user: TasklineServices["user"];
		/** The task's summary when its row was read with it (`repo.taskByNumber`): not read again. */
		summary?: TaskSummary;
	},
): Promise<TaskDetail> {
	const [summary, subtasks, activity, comments, watcherIds, files, time, dependencies] = await Promise.all([
		read ?? summaryOf(db, access, row),
		repo.subtaskRows(db, row.id).then((rows) => rows.map((each) => repo.summaryOfRow(each, access.project.key))),
		taskActivity(db, row.id).then((entries) => hideUnseenTasks(db, access, entries)),
		collab.listComments(db, row.id),
		collab.watcherIds(db, row.id),
		collab.filesOf(db, store, collab.TASK_FILES, [row.id]),
		taskTime(db, access, user, row.id),
		taskDependencies(db, access, row.id),
	]);
	const commentFiles = await collab.filesOf(
		db,
		store,
		collab.COMMENT_FILES,
		comments.map((comment) => comment.id),
	);
	const me = access.member?.id ?? null;
	const open = row.deletedAt === null;
	return {
		...summary,
		description: sanitizeRichText(row.descriptionHtml),
		checklistItems: row.checklist,
		reporterId: row.reporterId,
		subtasks,
		deletedAt: row.deletedAt?.toISOString() ?? null,
		version: row.version,
		activity,
		can: taskAccess(access, row).can,
		comments: comments.map((comment) => ({
			id: comment.id,
			authorId: comment.authorId,
			automation: comment.automation,
			html: sanitizeRichText(comment.bodyHtml),
			mentions: comment.mentions,
			attachments: commentFiles.get(comment.id) ?? [],
			createdAt: comment.createdAt.toISOString(),
			editedAt: comment.editedAt?.toISOString() ?? null,
			canEdit: open && access.can.comment && me !== null && comment.authorId === me,
			canDelete: access.can.comment && ((me !== null && comment.authorId === me) || access.can.manage),
		})),
		attachments: files.get(row.id) ?? [],
		watching: me !== null && watcherIds.includes(me),
		watcherIds,
		time,
		dependencies,
		assist: aiConfigured(),
	};
}
