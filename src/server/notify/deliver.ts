import "@tanstack/react-start/server-only";
import { waitUntil } from "@vercel/functions";
import { and, asc, eq, gt, inArray, isNull, lt, notInArray, or, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgTable, PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { PushMessage } from "@/lib/push/schema";
import { baseLocale, isLocale, type Locale } from "@/paraglide/runtime";
import type { Db } from "@/server/db/types";
import { type SendEmailOptions, sendEmail } from "@/server/email/send";
import type { EmailTemplateId } from "@/server/email/templates";
import type { EmailProvider } from "@/server/email/types";
import { errorFields, log } from "@/server/log";
import { type PushSender, sendPush } from "@/server/push/service";

/**
 * A product's notification emails (decision 0312; Taskline's pattern, 0214, which Kharcha
 * copied, 0286). Notifications are written in the change's transaction (each product's
 * `produce`); this sends them afterwards:
 *
 * - **instant** (`deliverInstant`, run with `waitUntil` after the commit): one email per
 *   recipient and thread (a task, a conversation), holding everything that change told
 *   them. Coalesced: when the same person got an email about the same thread less than
 *   `COALESCE_MS` ago, the new rows wait for the digest instead (they're in the app at once
 *   either way).
 * - **digest** (`sendDigests`, the daily job): per recipient, the unread rows not yet
 *   emailed (digest ones, and instant ones whose email never went), in one email.
 *
 * A row is claimed (`emailed_at` set) before its email is sent, so two senders never send
 * it twice; a failed send hands it back to the digest. A recipient who lost access since
 * the row was made (`reachable` false) gets no email about it, and a guest none at all.
 *
 * **Push** (decision 0380): a product with `push` also pushes each instant group to the devices
 * where its recipient turned push on, as it is delivered, coalesced or not: the push's tag is the
 * thread, so a newer one replaces the older one on the device without a sound. The digest
 * pushes nothing. A push that fails changes nothing here: the email and the inbox have the row.
 */

/** Two instant emails about one thread are at least this far apart: the second waits for the digest. */
export const COALESCE_MS = 5 * 60 * 1000;
/** Instant rows still unsent after this go in the digest (their `waitUntil` died, or nobody delivered them). */
const INSTANT_GRACE_MS = 10 * 60 * 1000;
/** A digest lists this many rows and says how many more there are. */
const DIGEST_MAX_ITEMS = 50;

/** The columns of a product's notification table the engine reads and writes (`email` is the row's mode). */
export type NotificationTable = PgTable & {
	id: AnyPgColumn;
	userId: AnyPgColumn;
	email: AnyPgColumn;
	emailedAt: AnyPgColumn;
	createdAt: AnyPgColumn;
};

/** What the engine needs of a row, joined to its recipient (`email` is their address). */
export type DeliveryRow = {
	id: string;
	userId: string;
	readAt: Date | null;
	email: string;
	guest: boolean | null;
	locale: string | null;
	/** Whether the recipient may still see what the row is about. */
	reachable: boolean;
};

/** An email as a product writes it (a template with its own data): the engine adds the recipient and their language. */
export type DeliveryMail = { [K in EmailTemplateId]: Omit<SendEmailOptions<K>, "to" | "locale"> }[EmailTemplateId];

/** A product's part: its table, its rows with their recipients, and its two emails. */
export type DeliverySpec<Row extends DeliveryRow> = {
	/** Its name in logs ("taskline"). */
	name: string;
	table: NotificationTable;
	/** The rows `where` picks, each joined to its recipient, in `order`. */
	select: (db: Db, where: SQL | undefined, order: ReadonlyArray<SQL>) => Promise<Row[]>;
	/** What coalesces: the column, and a row's value of it (null: the row is never coalesced). */
	thread: { column: AnyPgColumn; of: (row: Row) => string | null };
	/** One instant email: `rows` are what the change told `first`'s recipient about `first`'s thread. */
	instant: (first: Row, rows: Row[], locale: Locale) => DeliveryMail;
	/** One digest: the first `DIGEST_MAX_ITEMS` unread rows, and how many more there are. */
	digest: (first: Row, rows: Row[], more: number, locale: Locale) => DeliveryMail;
	/** Its web push: its name for its subscriptions ("taskline"), and the push for one instant group. */
	push?: { app: string; message: (first: Row, rows: Row[], locale: Locale) => PushMessage };
};

export type DeliveryResult = { sent: number; deferred: number; failed: number };

/** What delivery may be given instead of the real thing: the email provider, the pusher, the clock. */
export type DeliveryOptions = { provider?: EmailProvider; push?: PushSender; now?: Date };

/** The recipient's saved language, or the base one. */
const localeOf = (row: Pick<DeliveryRow, "locale">): Locale =>
	row.locale && isLocale(row.locale) ? row.locale : baseLocale;

const groupBy = <Row>(rows: ReadonlyArray<Row>, key: (row: Row) => string): Row[][] => {
	const groups = new Map<string, Row[]>();
	for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
	return [...groups.values()];
};

/** A product's deliverers over its notification table (see the module's comment). */
export function createDelivery<Row extends DeliveryRow>(spec: DeliverySpec<Row>) {
	const { table } = spec;

	const setMode = async (db: Db, ids: ReadonlyArray<string>, email: "none" | "digest") => {
		if (ids.length === 0) return;
		await db
			.update(table as PgTable)
			.set({ email } as PgUpdateSetSource<PgTable>)
			.where(inArray(table.id, [...ids]));
	};

	/** The rows whose recipient may still read them; the others will never be emailed. */
	const reachableRows = async (db: Db, rows: Row[]): Promise<Row[]> => {
		await setMode(
			db,
			rows.filter((row) => !row.reachable).map((row) => row.id),
			"none",
		);
		return rows.filter((row) => row.reachable);
	};

	/** Sets `emailed_at` on the rows still unclaimed; returns the ids this caller got. */
	const claim = async (db: Db, ids: ReadonlyArray<string>, now: Date): Promise<Set<string>> => {
		if (ids.length === 0) return new Set();
		const rows = (await db
			.update(table as PgTable)
			.set({ emailedAt: now } as PgUpdateSetSource<PgTable>)
			.where(and(inArray(table.id, [...ids]), isNull(table.emailedAt)))
			.returning({ id: table.id })) as Array<{ id: string }>;
		return new Set(rows.map((row) => row.id));
	};

	/** A send failed: the rows go back to the queue, for the digest. */
	const release = async (db: Db, ids: ReadonlyArray<string>) => {
		if (ids.length === 0) return;
		await db
			.update(table as PgTable)
			.set({ emailedAt: null, email: "digest" } as PgUpdateSetSource<PgTable>)
			.where(inArray(table.id, [...ids]));
	};

	/** Whether `row`'s recipient was emailed about its thread within the window (rows other than `except`). */
	const recentlyEmailed = async (db: Db, row: Row, thread: string, except: ReadonlyArray<string>, now: Date) => {
		const [hit] = await db
			.select({ id: table.id })
			.from(table as PgTable)
			.where(
				and(
					eq(table.userId, row.userId),
					eq(spec.thread.column, thread),
					eq(table.email, "instant"),
					gt(table.emailedAt, new Date(now.getTime() - COALESCE_MS)),
					notInArray(table.id, [...except]),
				),
			)
			.limit(1);
		return Boolean(hit);
	};

	/** Sends `mail` to `first`'s recipient; on failure the claimed rows go back to the digest. */
	const send = async (
		db: Db,
		first: Row,
		mine: Set<string>,
		mail: DeliveryMail,
		kind: string,
		options: DeliveryOptions,
	) => {
		try {
			await sendEmail({ ...mail, to: first.email, locale: localeOf(first) }, options.provider);
			return true;
		} catch (error) {
			await release(db, [...mine]);
			log("error", `${spec.name} ${kind} email failed`, { userId: first.userId, ...errorFields(error) });
			return false;
		}
	};

	/** Emails the instant notifications `ids` (those still unsent), one email per recipient and thread. */
	async function deliverInstant(
		db: Db,
		ids: ReadonlyArray<string>,
		options: DeliveryOptions = {},
	): Promise<DeliveryResult> {
		const { now = new Date() } = options;
		const result: DeliveryResult = { sent: 0, deferred: 0, failed: 0 };
		if (ids.length === 0) return result;
		const rows = await spec.select(
			db,
			and(inArray(table.id, [...ids]), eq(table.email, "instant"), isNull(table.emailedAt)),
			[asc(table.createdAt)],
		);
		const reachable = await reachableRows(db, rows);
		for (const group of groupBy(reachable, (row) => `${row.userId}:${spec.thread.of(row) ?? row.id}`)) {
			const [first] = group;
			if (!first) continue;
			const groupIds = group.map((row) => row.id);
			if (first.guest) {
				await setMode(db, groupIds, "none");
				continue;
			}
			if (spec.push) {
				const pusher = options.push ?? sendPush;
				await pusher(db, spec.push.app, first.userId, spec.push.message(first, group, localeOf(first)));
			}
			const thread = spec.thread.of(first);
			if (thread !== null && (await recentlyEmailed(db, first, thread, groupIds, now))) {
				await setMode(db, groupIds, "digest");
				result.deferred += group.length;
				continue;
			}
			const mine = await claim(db, groupIds, now);
			const claimed = group.filter((row) => mine.has(row.id));
			if (claimed.length === 0) continue;
			const mail = spec.instant(first, claimed, localeOf(first));
			if (await send(db, first, mine, mail, "notification", options)) result.sent++;
			else result.failed++;
		}
		return result;
	}

	/**
	 * The daily digest: per recipient, the notifications not yet emailed. Rows they already
	 * read are claimed without an email (they saw them). Safe to run twice: a claimed row is
	 * never sent again.
	 */
	async function sendDigests(db: Db, options: DeliveryOptions = {}): Promise<DeliveryResult> {
		const { now = new Date() } = options;
		const result: DeliveryResult = { sent: 0, deferred: 0, failed: 0 };
		const rows = await spec.select(
			db,
			and(
				isNull(table.emailedAt),
				or(
					eq(table.email, "digest"),
					and(eq(table.email, "instant"), lt(table.createdAt, new Date(now.getTime() - INSTANT_GRACE_MS))),
				),
			),
			[asc(table.userId), asc(table.createdAt)],
		);
		const reachable = await reachableRows(db, rows);
		for (const group of groupBy(reachable, (row) => row.userId)) {
			const [first] = group;
			if (!first) continue;
			const ids = group.map((row) => row.id);
			if (first.guest) {
				await setMode(db, ids, "none");
				continue;
			}
			const mine = await claim(db, ids, now);
			const unread = group.filter((row) => mine.has(row.id) && row.readAt === null);
			if (unread.length === 0) continue;
			const more = Math.max(0, unread.length - DIGEST_MAX_ITEMS);
			const mail = spec.digest(first, unread.slice(0, DIGEST_MAX_ITEMS), more, localeOf(first));
			if (await send(db, first, mine, mail, "digest", options)) result.sent++;
			else result.failed++;
		}
		return result;
	}

	/** The deliverer the middleware gives services: instant emails in the background, after the response. */
	const backgroundDelivery =
		(db: Db) =>
		(ids: string[]): void => {
			if (ids.length === 0) return;
			waitUntil(
				deliverInstant(db, ids).catch((error: unknown) => {
					log("error", `${spec.name} instant delivery failed`, errorFields(error));
				}),
			);
		};

	return { deliverInstant, sendDigests, backgroundDelivery };
}
