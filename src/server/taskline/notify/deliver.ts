import "@tanstack/react-start/server-only";
import { and, eq, type SQL, sql } from "drizzle-orm";
import { TASKLINE_NAME } from "@/features/taskline/lib/brand";
import { notificationSentence } from "@/features/taskline/lib/notifications";
import { SANDBOX_SEGMENT } from "@/features/taskline/types";
import { localizedUrl } from "@/lib/seo";
import type { Locale } from "@/paraglide/runtime";
import { tlMember, tlNotification, tlProject, tlProjectMember, tlWorkspace, user } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { createDelivery } from "@/server/notify/deliver";
import { noticeRef } from "../tasks/repository";

/**
 * Taskline's email (decision 0214), on the core's engine (decision 0312):
 * one instant email per recipient and task, coalesced per task, and the daily digest;
 * and a push with each instant email's news to the devices that turned it on (decision 0380).
 * A recipient deactivated, or taken off a private project, since the row was made gets
 * no email about it: titles and excerpts are what they lost access to.
 */

const columns = {
	id: tlNotification.id,
	userId: tlNotification.userId,
	taskId: tlNotification.taskId,
	projectId: tlNotification.projectId,
	kind: tlNotification.kind,
	data: tlNotification.data,
	readAt: tlNotification.readAt,
	email: user.email,
	name: user.name,
	guest: user.isAnonymous,
	locale: tlMember.locale,
	ws: sql<string>`case when ${tlWorkspace.kind} = 'sandbox' then ${SANDBOX_SEGMENT} else ${tlWorkspace.slug} end`,
	key: tlProject.key,
	reachable: sql<boolean>`${tlMember.id} is not null and ${tlMember.deactivatedAt} is null and (${tlProject.visibility} <> 'private' or exists (select 1 from ${tlProjectMember} where ${tlProjectMember.projectId} = ${tlNotification.projectId} and ${tlProjectMember.memberId} = ${tlMember.id}))`,
};

/** Notifications with their recipient (account and member row) and where they point. */
const select = (db: Db, where: SQL | undefined, order: ReadonlyArray<SQL>) =>
	db
		.select(columns)
		.from(tlNotification)
		.innerJoin(user, eq(user.id, tlNotification.userId))
		.innerJoin(tlWorkspace, eq(tlWorkspace.id, tlNotification.workspaceId))
		.innerJoin(tlProject, eq(tlProject.id, tlNotification.projectId))
		.leftJoin(
			tlMember,
			and(eq(tlMember.workspaceId, tlNotification.workspaceId), eq(tlMember.userId, tlNotification.userId)),
		)
		.where(where)
		.orderBy(...order);

type Row = Awaited<ReturnType<typeof select>>[number];

/** The task's ref with the project's key now, as the inbox shows it (a sandbox claim renames a clashing key). */
const refOf = (row: Row) => noticeRef(row.key, row.taskId, row.data.ref);

/** The email's heading: the task's ref and title, or the project's name. */
const headingOf = (row: Row) => (refOf(row) ? `${refOf(row)} · ${row.data.title ?? ""}` : (row.data.project ?? ""));

const linkOf = (row: Row, locale: Locale) => {
	const ref = refOf(row);
	return localizedUrl(ref ? `/app/taskline/${row.ws}/t/${ref}` : `/app/taskline/${row.ws}/p/${row.key}`, locale);
};

export const { deliverInstant, sendDigests, backgroundDelivery } = createDelivery<Row>({
	name: "taskline",
	table: tlNotification,
	select,
	// A task's rows coalesce; a project's (no task) never do.
	thread: { column: tlNotification.taskId, of: (row) => row.taskId },
	instant: (first, rows, locale) => ({
		template: "taskline-notification",
		siteName: TASKLINE_NAME,
		data: {
			heading: headingOf(first),
			items: rows.map((row) => notificationSentence(row.kind, row.data, locale)),
			excerpt: rows.find((row) => row.data.excerpt)?.data.excerpt,
			url: linkOf(first, locale),
			settingsUrl: localizedUrl("/app/taskline/settings", locale),
		},
	}),
	push: {
		app: "taskline",
		message: (first, rows, locale) => ({
			title: headingOf(first) || TASKLINE_NAME,
			body: [
				...rows.map((row) => notificationSentence(row.kind, row.data, locale)),
				rows.find((row) => row.data.excerpt)?.data.excerpt,
			]
				.filter(Boolean)
				.join("\n"),
			url: linkOf(first, locale),
			tag: `taskline:${first.taskId ?? first.id}`,
			icon: "/taskline/icon-192.png",
			lang: locale,
		}),
	},
	digest: (first, rows, more, locale) => ({
		template: "taskline-digest",
		siteName: TASKLINE_NAME,
		data: {
			name: first.name,
			items: rows.map((row) => ({
				id: row.id,
				text: notificationSentence(row.kind, row.data, locale),
				title: row.data.title ?? row.data.project ?? "",
				url: linkOf(row, locale),
			})),
			more,
			url: localizedUrl("/app/taskline/inbox", locale),
			settingsUrl: localizedUrl("/app/taskline/settings", locale),
		},
	}),
});
