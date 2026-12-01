import "@tanstack/react-start/server-only";
import { lt, sql } from "drizzle-orm";
import { rollupDays, storedDays as storedRows, utcDayOf } from "@/server/db/daily";
import { pdDailyStat, pdPlay, pdSearchStat } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { utcDay } from "./stats";

/**
 * The overview's rollup (PLAN Task 69, decision 0242): `pd_play` per UTC day into
 * `pd_daily_stat`, which outlives the plays, and the 90-day prune of `pd_play` and
 * `pd_search_stat`.
 */

const DAY_MS = 86_400_000;
/** Plays and search counts older than this are deleted by the daily job. */
export const KEEP_DAYS = 90;

export type DailyRow = Omit<typeof pdDailyStat.$inferInsert, "updatedAt"> & {
	day: string;
	accountPlays: number;
	guestPlays: number;
	anonymousPlays: number;
	failed: number;
	viewers: number;
	watchedS: number;
};

const count = (filter: ReturnType<typeof sql>) => sql<number>`(count(*) filter (where ${filter}))::int`;

/**
 * Seconds watched in all, at most what an integer holds: plays are reported by anyone's browser, and
 * a made-up day must not fail the rollup or the overview.
 */
export const watchedSeconds = sql<number>`least(coalesce(sum(${pdPlay.watchedS}), 0), 2147483647)::int`;

/** Each day's plays from `since`, up to `until`. A party's plays count: they were watched. */
export function playsPerDay(db: Db, since: Date, until: Date): Promise<DailyRow[]> {
	return (
		db
			.select({
				day: utcDayOf(pdPlay.createdAt),
				accountPlays: count(sql`${pdPlay.viewerKind} = 'account'`),
				guestPlays: count(sql`${pdPlay.viewerKind} = 'guest'`),
				anonymousPlays: count(sql`${pdPlay.viewerKind} = 'anonymous'`),
				failed: count(sql`${pdPlay.failed}`),
				viewers: sql<number>`(count(distinct ${pdPlay.viewerKey}))::int`,
				watchedS: watchedSeconds,
			})
			.from(pdPlay)
			.where(sql`${pdPlay.createdAt} >= ${since} and ${pdPlay.createdAt} < ${until}`)
			// By position: every value in a `sql` template is its own parameter, so the expression would not match (apps.md).
			.groupBy(sql`1`)
			.orderBy(sql`1`)
	);
}

export type DailyResult = { days: number; prunedPlays: number; prunedSearches: number };

/**
 * The daily job's rollup into `pd_daily_stat` (the core's `rollupDays`), then the prune.
 * Running it twice in a day replaces today's row and deletes nothing more.
 */
export async function rollupDaily(db: Db, now: Date = new Date()): Promise<DailyResult> {
	const rows = await rollupDays(db, pdDailyStat, {
		now,
		backfillDays: KEEP_DAYS,
		count: (since, until) => playsPerDay(db, since, until),
	});
	const cutoff = new Date(now.getTime() - KEEP_DAYS * DAY_MS);
	const prunedPlays = await db.delete(pdPlay).where(lt(pdPlay.createdAt, cutoff)).returning({ id: pdPlay.id });
	const prunedSearches = await db
		.delete(pdSearchStat)
		.where(lt(pdSearchStat.day, utcDay(cutoff)))
		.returning({ day: pdSearchStat.day });
	return { days: rows.length, prunedPlays: prunedPlays.length, prunedSearches: prunedSearches.length };
}

/** The stored days from `day`, oldest first. */
export const storedDays = (db: Db, day: string): Promise<DailyRow[]> => storedRows(db, pdDailyStat, day);
