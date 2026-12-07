import "@tanstack/react-start/server-only";
import { eq, type SQL, sql } from "drizzle-orm";
import { KHARCHA_NAME } from "@/features/kharcha/lib/brand";
import {
	type NotifyTarget,
	notificationSentence,
	notifyPath,
	parseThread,
	type ThreadKey,
} from "@/features/kharcha/lib/notifications";
import { localizedUrl } from "@/lib/seo";
import type { Locale } from "@/paraglide/runtime";
import { khGroupMember, khNotification, khPerson, khProfile, user } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { createDelivery } from "@/server/notify/deliver";

/**
 * Kharcha's email of notifications (decision 0286, Taskline's pattern: 0214), on the core's
 * engine (decision 0312): one `kharcha-notification` per recipient and thread, coalesced per
 * thread, and the daily `kharcha-digest`. Someone who left a group since gets no email about
 * it. Everything is in the recipient's language (`kh_profile.locale`). Each instant email's news
 * is also pushed to the devices that turned push on (decision 0380).
 */

const columns = {
	id: khNotification.id,
	userId: khNotification.userId,
	kind: khNotification.kind,
	thread: khNotification.thread,
	data: khNotification.data,
	readAt: khNotification.readAt,
	email: user.email,
	name: user.name,
	guest: user.isAnonymous,
	locale: khProfile.locale,
	reachable: sql<boolean>`(${khNotification.groupId} is null or exists (select 1 from ${khGroupMember}
		inner join ${khPerson} on ${khPerson.id} = ${khGroupMember.personId}
		where ${khGroupMember.groupId} = ${khNotification.groupId} and ${khPerson.userId} = ${khNotification.userId}
			and ${khGroupMember.leftAt} is null))`,
};

const select = (db: Db, where: SQL | undefined, order: ReadonlyArray<SQL>) =>
	db
		.select(columns)
		.from(khNotification)
		.innerJoin(user, eq(user.id, khNotification.userId))
		.leftJoin(khProfile, eq(khProfile.userId, khNotification.userId))
		.where(where)
		.orderBy(...order);

type Row = Awaited<ReturnType<typeof select>>[number];

const linkOf = (thread: string, locale: Locale) => localizedUrl(notifyPath(thread as NotifyTarget), locale);

/** The email's heading: the group's name, the expense's title, or who wrote to them. */
const headingOf = (row: Row, locale: Locale) => {
	const { kind } = parseThread(row.thread as ThreadKey);
	const data = row.data;
	if (row.thread.startsWith("b:")) return notificationSentence(row.kind, data, locale);
	if (kind === "g") return data.group ?? data.title ?? KHARCHA_NAME;
	if (kind === "e") return data.title ?? KHARCHA_NAME;
	return data.actor ?? notificationSentence(row.kind, data, locale);
};

export const { deliverInstant, sendDigests, backgroundDelivery } = createDelivery<Row>({
	name: "kharcha",
	table: khNotification,
	select,
	thread: { column: khNotification.thread, of: (row) => row.thread },
	instant: (first, rows, locale) => ({
		template: "kharcha-notification",
		siteName: KHARCHA_NAME,
		data: {
			heading: headingOf(first, locale),
			items: rows.map((row) => notificationSentence(row.kind, row.data, locale)),
			excerpt: rows.find((row) => row.data.excerpt)?.data.excerpt,
			url: linkOf(first.thread, locale),
			settingsUrl: localizedUrl("/app/kharcha/settings/notifications", locale),
		},
	}),
	push: {
		app: "kharcha",
		message: (first, rows, locale) => ({
			title: headingOf(first, locale),
			body: [
				...rows.map((row) => notificationSentence(row.kind, row.data, locale)),
				rows.find((row) => row.data.excerpt)?.data.excerpt,
			]
				.filter(Boolean)
				.join("\n"),
			url: linkOf(first.thread, locale),
			tag: `kharcha:${first.thread}`,
			icon: "/kharcha/icon-192.png",
			lang: locale,
		}),
	},
	digest: (first, rows, more, locale) => ({
		template: "kharcha-digest",
		siteName: KHARCHA_NAME,
		data: {
			name: first.name,
			items: rows.map((row) => ({
				id: row.id,
				text: notificationSentence(row.kind, row.data, locale),
				url: linkOf(row.thread, locale),
			})),
			more,
			url: localizedUrl("/app/kharcha/home", locale),
			settingsUrl: localizedUrl("/app/kharcha/settings/notifications", locale),
		},
	}),
});
