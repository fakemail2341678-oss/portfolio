import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rollupDays, storedDays, utcDayOf } from "@/server/db/daily";
import { createTestDb } from "../utils/test-db";

/** The admin overviews' daily rollup (decision 0312), over a table of its own so no product is needed. */

const stat = pgTable("daily_test", {
	day: text("day").primaryKey(),
	count: integer("count").notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

const env = await createTestDb();
const { db } = env;

/** What `count` was asked for, and the rows it answers: one per day in [since, until). */
const asked: Array<[string, string]> = [];
const counts = new Map<string, number>();
const count = async (since: Date, until: Date) => {
	asked.push([since.toISOString(), until.toISOString()]);
	return [...counts]
		.filter(([day]) => day >= since.toISOString().slice(0, 10) && new Date(`${day}T00:00:00Z`) < until)
		.map(([day, value]) => ({ day, count: value }));
};

beforeAll(async () => {
	await env.client.exec(
		"create table daily_test (day text primary key, count integer not null, updated_at timestamptz not null)",
	);
});

beforeEach(async () => {
	await env.client.exec("delete from daily_test");
	asked.length = 0;
	counts.clear();
});

afterAll(() => env.close());

describe("rollupDays", () => {
	it("starts at the backfill on its first run, then at the last stored day, which it writes again", async () => {
		counts.set("2026-11-01", 3).set("2026-11-09", 5).set("2026-11-10", 1);
		const first = await rollupDays(db, stat, { now: new Date("2026-11-10T12:00:00Z"), backfillDays: 5, count });
		// The oldest day from its start: counted from noon, its half would be stored as the whole day.
		expect(asked[0]).toEqual(["2026-11-05T00:00:00.000Z", "2026-11-10T12:00:00.000Z"]);
		expect(first.map((row) => row.day)).toEqual(["2026-11-09", "2026-11-10"]);

		counts.set("2026-11-10", 4).set("2026-11-11", 2);
		const now = new Date("2026-11-11T08:00:00Z");
		expect(await rollupDays(db, stat, { now, backfillDays: 5, count })).toHaveLength(2);
		expect(asked[1]).toEqual(["2026-11-10T00:00:00.000Z", "2026-11-11T08:00:00.000Z"]);
		const rows = await db.select().from(stat).orderBy(stat.day);
		expect(rows.map((row) => [row.day, row.count, row.updatedAt.toISOString()])).toEqual([
			["2026-11-09", 5, "2026-11-10T12:00:00.000Z"],
			["2026-11-10", 4, now.toISOString()],
			["2026-11-11", 2, now.toISOString()],
		]);
	});

	it("never reaches back past the backfill, however old the last stored day", async () => {
		await db.insert(stat).values({ day: "2026-01-01", count: 1, updatedAt: new Date("2026-01-02T00:00:00Z") });
		await rollupDays(db, stat, { now: new Date("2026-11-10T00:00:00Z"), backfillDays: 2, count });
		expect(asked[0]?.[0]).toBe("2026-11-08T00:00:00.000Z");
	});
});

describe("storedDays", () => {
	it("reads a range of days oldest first, or every day from one, without updatedAt", async () => {
		const updatedAt = new Date();
		await db.insert(stat).values([
			{ day: "2026-11-03", count: 3, updatedAt },
			{ day: "2026-11-01", count: 1, updatedAt },
			{ day: "2026-11-02", count: 2, updatedAt },
		]);
		expect(await storedDays(db, stat, "2026-11-02", "2026-11-03")).toEqual([{ day: "2026-11-02", count: 2 }]);
		expect((await storedDays(db, stat, "2026-11-02")).map((row) => row.day)).toEqual(["2026-11-02", "2026-11-03"]);
	});
});

describe("utcDayOf", () => {
	it("gives a timestamp's day in UTC", async () => {
		await db.insert(stat).values({ day: "x", count: 0, updatedAt: new Date("2026-11-10T23:30:00-02:00") });
		expect(await db.select({ day: utcDayOf(stat.updatedAt) }).from(stat)).toEqual([{ day: "2026-11-11" }]);
	});
});
