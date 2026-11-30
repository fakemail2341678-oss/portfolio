import "@tanstack/react-start/server-only";
import { and, asc, desc, gte, lt, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn, PgTable, PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { Db } from "./types";

/**
 * The admin overviews' daily counts (decision 0312: Marquee, Chaal and Kharcha each wrote
 * this, 0242, 0274, 0290). A product counts its rows per UTC day; the daily job stores the
 * counts in its `<prefix>_daily_stat` table, which outlives the rows it counted, and the
 * overview reads the stored days plus today's live counts.
 */

const DAY_MS = 86_400_000;

/** A daily stats table: one row per UTC day (`day`, "YYYY-MM-DD", its key), and when it was written. */
export type DailyTable = PgTable & { day: AnyPgColumn; updatedAt: AnyPgColumn };

/** A timestamp's UTC day, "YYYY-MM-DD". Group by it by position (`groupBy(sql\`1\`)`): each `sql` value is its own parameter. */
export const utcDayOf = (column: AnyPgColumn | SQL) => sql<string>`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD')`;

/**
 * Rolls up every day since the last one stored (that day again, as it may have been
 * partial), back at most `backfillDays`, through to `now`: a missed run fills in. Running it
 * twice in a day replaces today's row. `count` gives each day's counts in [since, until).
 * Returns the days written.
 */
export async function rollupDays<Row extends { day: string }>(
	db: Db,
	table: DailyTable,
	{
		now,
		backfillDays,
		count,
	}: { now: Date; backfillDays: number; count: (since: Date, until: Date) => Promise<Row[]> },
): Promise<Row[]> {
	// From the start of a UTC day: a day counted from mid-morning would be stored as the whole
	// day, and only the latest stored day is ever counted again.
	const cutoff = new Date(Math.floor((now.getTime() - backfillDays * DAY_MS) / DAY_MS) * DAY_MS);
	const [latest] = (await db
		.select({ day: table.day })
		.from(table as PgTable)
		.orderBy(desc(table.day))
		.limit(1)) as Array<{ day: string }>;
	const from = latest ? new Date(`${latest.day}T00:00:00Z`) : cutoff;
	const rows = await count(from < cutoff ? cutoff : from, now);
	for (const row of rows) {
		const { day: _day, ...figures } = row;
		await db
			.insert(table as PgTable)
			.values({ ...row, updatedAt: now } as PgTable["$inferInsert"])
			.onConflictDoUpdate({ target: table.day, set: { ...figures, updatedAt: now } as PgUpdateSetSource<PgTable> });
	}
	return rows;
}

/** The stored days from `day` up to (not including) `before`, or all after it, oldest first. */
export async function storedDays<T extends DailyTable>(
	db: Db,
	table: T,
	day: string,
	before?: string,
): Promise<Array<Omit<T["$inferSelect"], "updatedAt">>> {
	const rows = (await db
		.select()
		.from(table as PgTable)
		.where(and(gte(table.day, day), before === undefined ? undefined : lt(table.day, before)))
		.orderBy(asc(table.day))) as Array<T["$inferSelect"]>;
	return rows.map(({ updatedAt: _updatedAt, ...row }) => row);
}
