import { sql } from "drizzle-orm";
import { integer, pgTable, text } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { saveVersioned, singletonRow, sqlRows } from "@/server/db/crud";
import { code } from "../utils/outcome";
import { createTestDb } from "../utils/test-db";

/**
 * The repository helpers a settings table uses (decision 0312), over a table of their own,
 * so they are tested with every product stripped: `singletonRow` and `saveVersioned`; and
 * `sqlRows`, which reads a raw query through a schema (decision 0327).
 */

const settings = pgTable("crud_settings_test", {
	id: integer("id").primaryKey(),
	banner: text("banner").notNull().default(""),
	version: integer("version").notNull().default(1),
});

const env = await createTestDb();
const { db } = env;

beforeAll(async () => {
	await env.client.exec(
		"create table crud_settings_test (id integer primary key, banner text not null default '', version integer not null default 1)",
	);
});

beforeEach(async () => {
	await env.client.exec("delete from crud_settings_test");
});

afterAll(() => env.close());

describe("singletonRow", () => {
	it("makes the row with its defaults when there is none, and reads it after", async () => {
		expect(await singletonRow(db, settings, 1, "Settings")).toEqual({ id: 1, banner: "", version: 1 });
		await db.update(settings).set({ banner: "Hello" });
		expect(await singletonRow(db, settings, 1, "Settings")).toEqual({ id: 1, banner: "Hello", version: 1 });
	});

	it("gives two callers making it at once the same row", async () => {
		const [first, second] = await Promise.all([
			singletonRow(db, settings, 1, "Settings"),
			singletonRow(db, settings, 1, "Settings"),
		]);
		expect(first).toEqual(second);
		expect(await db.select().from(settings)).toHaveLength(1);
	});
});

describe("saveVersioned", () => {
	it("saves from the current version and bumps it; an older version is a stale CONFLICT", async () => {
		await singletonRow(db, settings, 1, "Settings");
		const saved = await saveVersioned(db, settings, { id: 1, version: 1, set: { banner: "One" }, what: "Settings" });
		expect(saved).toEqual({ id: 1, banner: "One", version: 2 });
		expect(
			await code(saveVersioned(db, settings, { id: 1, version: 1, set: { banner: "Two" }, what: "Settings" })),
		).toBe("CONFLICT");
	});

	it("says NOT_FOUND for a row that isn't there", async () => {
		expect(await code(saveVersioned(db, settings, { id: 9, version: 1, set: { banner: "x" }, what: "Settings" }))).toBe(
			"NOT_FOUND",
		);
	});
});

describe("sqlRows", () => {
	const totals = z.object({ banner: z.string(), total: z.coerce.number() });

	it("reads a raw query's rows through their schema: a sum is text from Postgres, a number here", async () => {
		await db.insert(settings).values([
			{ id: 1, banner: "a", version: 2 },
			{ id: 2, banner: "a", version: 3 },
			{ id: 3, banner: "b", version: 4 },
		]);
		const rows = await sqlRows(
			db,
			sql`select ${settings.banner} as banner, sum(${settings.version}) as total from ${settings} group by 1 order by 1`,
			totals,
		);
		expect(rows).toEqual([
			{ banner: "a", total: 5 },
			{ banner: "b", total: 4 },
		]);
	});

	it("throws when a column isn't what the schema says, instead of passing it on", async () => {
		await db.insert(settings).values({ id: 1, banner: "a" });
		await expect(sqlRows(db, sql`select ${settings.id} as banner from ${settings}`, totals)).rejects.toThrow();
	});
});
