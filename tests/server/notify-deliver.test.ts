import { asc, eq, inArray, type SQL } from "drizzle-orm";
import { boolean, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { user } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import type { EmailMessage, EmailProvider } from "@/server/email/types";
import { COALESCE_MS, createDelivery } from "@/server/notify/deliver";
import { deliverAfter } from "@/server/notify/deliver-after";
import type { PushSender } from "@/server/push/service";
import { createTestDb } from "../utils/test-db";

/**
 * The core's notification email engine (decision 0312) over a table of its own, so it is
 * tested without any product: instant emails per recipient and thread, coalescing, the
 * digest, guests, recipients who lost access, and a failed send.
 */

const note = pgTable("notify_test", {
	id: text("id").primaryKey(),
	userId: text("user_id").notNull(),
	thread: text("thread"),
	email: text("email").notNull().default("instant"),
	emailedAt: timestamp("emailed_at", { withTimezone: true }),
	readAt: timestamp("read_at", { withTimezone: true }),
	reachable: boolean("reachable").notNull().default(true),
	locale: text("locale"),
	createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

const select = (db: Db, where: SQL | undefined, order: ReadonlyArray<SQL>) =>
	db
		.select({
			id: note.id,
			userId: note.userId,
			thread: note.thread,
			readAt: note.readAt,
			reachable: note.reachable,
			locale: note.locale,
			email: user.email,
			name: user.name,
			guest: user.isAnonymous,
		})
		.from(note)
		.innerJoin(user, eq(user.id, note.userId))
		.where(where)
		.orderBy(...order);

type Row = Awaited<ReturnType<typeof select>>[number];

const { deliverInstant, sendDigests } = createDelivery<Row>({
	name: "test",
	table: note,
	select,
	thread: { column: note.thread, of: (row) => row.thread },
	// A core template, so the test needs no product: the ids go in the name, the thread in the link.
	instant: (_first, rows) => ({
		template: "welcome",
		data: { name: rows.map((row) => row.id).join(","), url: `https://example.com/${rows[0]?.thread}` },
	}),
	digest: (_first, rows, more) => ({
		template: "welcome",
		data: { name: rows.map((row) => row.id).join(","), url: `https://example.com/more/${more}` },
	}),
});

const env = await createTestDb();
const { db } = env;

let failing = false;
const sent: EmailMessage[] = [];
const provider: EmailProvider = {
	name: "console",
	send: async (message) => {
		if (failing) throw new Error("provider down");
		sent.push(message);
		return { id: `fake-${sent.length}` };
	},
};

const now = new Date("2026-11-23T10:00:00Z");
const minutes = (count: number) => new Date(now.getTime() + count * 60_000);

const add = (rows: Array<Partial<typeof note.$inferInsert> & { id: string }>) =>
	db.insert(note).values(rows.map((row) => ({ userId: "ann", thread: "t1", createdAt: now, ...row })));

const modes = async (ids: string[]) =>
	Object.fromEntries(
		(await db.select().from(note).where(inArray(note.id, ids)).orderBy(asc(note.id))).map((row) => [
			row.id,
			row.emailedAt ? `${row.email}, emailed` : row.email,
		]),
	);

beforeAll(async () => {
	await env.client.exec(`create table notify_test (
		id text primary key,
		user_id text not null references "user"(id) on delete cascade,
		thread text,
		email text not null default 'instant',
		emailed_at timestamptz,
		read_at timestamptz,
		reachable boolean not null default true,
		locale text,
		created_at timestamptz not null default now()
	)`);
});

beforeEach(async () => {
	await env.client.exec("delete from notify_test");
	await env.reset();
	await db.insert(user).values([
		{ id: "ann", name: "Ann", email: "ann@example.com" },
		{ id: "bob", name: "Bob", email: "bob@example.com" },
		{ id: "guest", name: "Guest", email: "guest@anonymous.placeholder.invalid", isAnonymous: true },
	]);
	sent.length = 0;
	failing = false;
});

afterAll(() => env.close());

describe("createDelivery: instant emails", () => {
	it("sends one email per recipient and thread, and never the same rows twice", async () => {
		await add([{ id: "a1" }, { id: "a2" }, { id: "a3", thread: "t2" }, { id: "b1", userId: "bob" }]);
		const ids = ["a1", "a2", "a3", "b1"];
		expect(await deliverInstant(db, ids, { provider, now })).toEqual({ sent: 3, deferred: 0, failed: 0 });
		expect(sent.map((message) => [message.to, message.html.match(/a1,a2|a3|b1/)?.[0]])).toEqual([
			["ann@example.com", "a1,a2"],
			["ann@example.com", "a3"],
			["bob@example.com", "b1"],
		]);
		expect(await deliverInstant(db, ids, { provider, now })).toEqual({ sent: 0, deferred: 0, failed: 0 });
		expect(sent).toHaveLength(3);
	});

	it("holds a thread's next rows for the digest within the coalescing window, and not after it", async () => {
		await add([{ id: "a1" }]);
		await deliverInstant(db, ["a1"], { provider, now });
		await add([{ id: "a2", createdAt: minutes(1) }]);
		expect(await deliverInstant(db, ["a2"], { provider, now: minutes(1) })).toEqual({
			sent: 0,
			deferred: 1,
			failed: 0,
		});
		expect(await modes(["a2"])).toEqual({ a2: "digest" });

		const after = new Date(now.getTime() + COALESCE_MS + 60_000);
		await add([{ id: "a3", createdAt: after }]);
		expect(await deliverInstant(db, ["a3"], { provider, now: after })).toEqual({ sent: 1, deferred: 0, failed: 0 });
	});

	it("never coalesces rows without a thread", async () => {
		await add([
			{ id: "a1", thread: null },
			{ id: "a2", thread: null },
		]);
		expect(await deliverInstant(db, ["a1", "a2"], { provider, now })).toEqual({ sent: 2, deferred: 0, failed: 0 });
	});

	it("emails no guest and no one who lost access, and marks their rows so", async () => {
		await add([
			{ id: "g1", userId: "guest" },
			{ id: "a1", reachable: false },
			{ id: "a2", email: "digest" },
		]);
		expect(await deliverInstant(db, ["g1", "a1", "a2"], { provider, now })).toEqual({
			sent: 0,
			deferred: 0,
			failed: 0,
		});
		expect(await modes(["g1", "a1", "a2"])).toEqual({ a1: "none", a2: "digest", g1: "none" });
		expect(sent).toEqual([]);
	});

	it("hands the rows of a failed send back to the digest", async () => {
		await add([{ id: "a1" }]);
		failing = true;
		expect(await deliverInstant(db, ["a1"], { provider, now })).toEqual({ sent: 0, deferred: 0, failed: 1 });
		expect(await modes(["a1"])).toEqual({ a1: "digest" });
		failing = false;
		expect(await sendDigests(db, { provider, now: minutes(1) })).toEqual({ sent: 1, deferred: 0, failed: 0 });
	});
});

describe("createDelivery: the digest", () => {
	it("sends one email per recipient of the unread rows, with instant rows left over after the grace", async () => {
		await add([
			{ id: "a1", email: "digest" },
			{ id: "a2", email: "digest", readAt: now },
			{ id: "a3", email: "instant", createdAt: minutes(-30) },
			{ id: "a4", email: "instant" },
			{ id: "b1", userId: "bob", email: "digest", readAt: now },
		]);
		expect(await sendDigests(db, { provider, now })).toEqual({ sent: 1, deferred: 0, failed: 0 });
		expect(sent.map((message) => [message.to, message.html.match(/a3,a1/)?.[0]])).toEqual([
			["ann@example.com", "a3,a1"],
		]);
		// The read rows are claimed without an email; the fresh instant row waits for its own send.
		expect(await modes(["a1", "a2", "a3", "a4", "b1"])).toEqual({
			a1: "digest, emailed",
			a2: "digest, emailed",
			a3: "instant, emailed",
			a4: "instant",
			b1: "digest, emailed",
		});
		expect(await sendDigests(db, { provider, now })).toEqual({ sent: 0, deferred: 0, failed: 0 });
	});

	it("lists the first fifty rows and counts the rest", async () => {
		await add(
			Array.from({ length: 52 }, (_, index) => ({
				id: `a${String(index).padStart(2, "0")}`,
				email: "digest",
				createdAt: minutes(-60 + index),
			})),
		);
		await sendDigests(db, { provider, now });
		expect(sent).toHaveLength(1);
		expect(sent[0]?.html).toContain("a49");
		expect(sent[0]?.html).not.toContain("a50");
		expect(sent[0]?.html).toContain("https://example.com/more/2");
	});
});

describe("createDelivery: push (decision 0380)", () => {
	const pushing = createDelivery<Row>({
		name: "test",
		table: note,
		select,
		thread: { column: note.thread, of: (row) => row.thread },
		instant: (_first, rows) => ({
			template: "welcome",
			data: { name: rows.map((row) => row.id).join(","), url: "https://example.com/" },
		}),
		digest: (_first, rows) => ({
			template: "welcome",
			data: { name: rows.map((row) => row.id).join(","), url: "https://example.com/" },
		}),
		push: {
			app: "test",
			message: (first, rows, locale) => ({
				title: first.thread ?? "",
				body: rows.map((row) => row.id).join(","),
				url: "/",
				tag: `test:${first.thread}`,
				lang: locale,
			}),
		},
	});

	it("pushes each instant group, a coalesced one too, and nothing to a guest or from the digest", async () => {
		const push = vi.fn<PushSender>(async () => 1);
		await add([{ id: "a1" }, { id: "a2" }, { id: "b1", userId: "bob", locale: "ne" }, { id: "g1", userId: "guest" }]);
		await pushing.deliverInstant(db, ["a1", "a2", "b1", "g1"], { provider, push, now });
		expect(push.mock.calls.map(([, app, userId, message]) => [app, userId, message])).toEqual([
			["test", "ann", { title: "t1", body: "a1,a2", url: "/", tag: "test:t1", lang: "en" }],
			["test", "bob", { title: "t1", body: "b1", url: "/", tag: "test:t1", lang: "ne" }],
		]);

		// Within the coalescing window the email waits for the digest; the push goes (its tag replaces the last).
		await add([{ id: "a3", createdAt: minutes(1) }]);
		expect(await pushing.deliverInstant(db, ["a3"], { provider, push, now: minutes(1) })).toMatchObject({
			deferred: 1,
		});
		expect(push).toHaveBeenCalledTimes(3);
		await pushing.sendDigests(db, { provider, push, now: minutes(30) });
		expect(push).toHaveBeenCalledTimes(3);
	});
});

describe("deliverAfter", () => {
	it("hands the ids to the deliverer, and nothing when there are none or no deliverer", () => {
		const deliver = vi.fn();
		deliverAfter(deliver, ["a1", "a2"]);
		deliverAfter(deliver, []);
		deliverAfter(undefined, ["a3"]);
		expect(deliver.mock.calls).toEqual([[["a1", "a2"]]]);
	});
});
