import "@tanstack/react-start/server-only";
import { sql } from "drizzle-orm";
import { CHAAL_GAME_MODES, type ChaalGameMode } from "@/features/chaal/admin/schema";
import { rollupDays, storedDays as storedRows, utcDayOf } from "@/server/db/daily";
import { chActivity, chDailyStat, chPuzzleAttempt } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { ACTIVITY_DAYS } from "./activity";

/**
 * The overview's rollup (PLAN Task 84, decision 0274): `ch_activity` and the puzzles played
 * and solved of `ch_puzzle_attempt` per UTC day into `ch_daily_stat`, which outlives the activity's 90
 * days. The daily job runs it before the prune.
 */

export type DailyRow = {
	day: string;
	players: number;
	connects: number;
	games: Record<ChaalGameMode, number>;
	puzzles: number;
	puzzlesSolved: number;
	analyses: number;
};

const counted = (filter: ReturnType<typeof sql>) => sql<number>`(count(*) filter (where ${filter}))::int`;

export const noGames = (): Record<ChaalGameMode, number> =>
	Object.fromEntries(CHAAL_GAME_MODES.map((mode) => [mode, 0])) as Record<ChaalGameMode, number>;

/** Each day's activity from `since`, up to `until`, oldest first. */
export async function activityPerDay(db: Db, since: Date, until: Date): Promise<DailyRow[]> {
	const window = (column: typeof chActivity.at | typeof chPuzzleAttempt.at) =>
		sql`${column} >= ${since} and ${column} < ${until}`;
	const [rows, puzzles] = await Promise.all([
		db
			.select({
				day: utcDayOf(chActivity.at),
				players: sql<number>`(count(distinct ${chActivity.userId}))::int`,
				connects: counted(sql`${chActivity.kind} = 'connect'`),
				analyses: counted(sql`${chActivity.kind} = 'analysis'`),
				ai: counted(sql`${chActivity.kind} = 'game' and ${chActivity.mode} = 'ai'`),
				challenge: counted(sql`${chActivity.kind} = 'game' and ${chActivity.mode} = 'challenge'`),
				seek: counted(sql`${chActivity.kind} = 'game' and ${chActivity.mode} = 'seek'`),
				lichess: counted(sql`${chActivity.kind} = 'game' and ${chActivity.mode} = 'lichess'`),
				localEngine: counted(sql`${chActivity.kind} = 'game' and ${chActivity.mode} = 'local-engine'`),
				localBoard: counted(sql`${chActivity.kind} = 'game' and ${chActivity.mode} = 'local-board'`),
			})
			.from(chActivity)
			.where(window(chActivity.at))
			// By position: every value in a `sql` template is its own parameter, so the expression would not match (apps.md).
			.groupBy(sql`1`)
			.orderBy(sql`1`),
		db
			.select({
				day: utcDayOf(chPuzzleAttempt.at),
				played: sql<number>`count(*)::int`,
				solved: counted(sql`${chPuzzleAttempt.won}`),
			})
			.from(chPuzzleAttempt)
			.where(window(chPuzzleAttempt.at))
			.groupBy(sql`1`),
	]);
	const puzzlesOn = new Map(puzzles.map((row) => [row.day, row]));
	const days = new Set([...rows.map((row) => row.day), ...puzzlesOn.keys()]);
	const byDay = new Map(rows.map((row) => [row.day, row]));
	return [...days].sort().map((day) => {
		const row = byDay.get(day);
		return {
			day,
			players: row?.players ?? 0,
			connects: row?.connects ?? 0,
			games: {
				ai: row?.ai ?? 0,
				challenge: row?.challenge ?? 0,
				seek: row?.seek ?? 0,
				lichess: row?.lichess ?? 0,
				"local-engine": row?.localEngine ?? 0,
				"local-board": row?.localBoard ?? 0,
			},
			puzzles: puzzlesOn.get(day)?.played ?? 0,
			puzzlesSolved: puzzlesOn.get(day)?.solved ?? 0,
			analyses: row?.analyses ?? 0,
		};
	});
}

/** The daily job's rollup into `ch_daily_stat` (the core's `rollupDays`): how many days were written. */
export async function rollupDaily(db: Db, now: number = Date.now()): Promise<number> {
	const rows = await rollupDays(db, chDailyStat, {
		now: new Date(now),
		backfillDays: ACTIVITY_DAYS,
		count: (since, until) => activityPerDay(db, since, until),
	});
	return rows.length;
}

/** The stored days from `day` up to (not including) `before`, oldest first. */
export async function storedDays(db: Db, day: string, before: string): Promise<DailyRow[]> {
	const rows = await storedRows(db, chDailyStat, day, before);
	return rows.map(({ games, ...row }) => ({ ...row, games: { ...noGames(), ...games } }));
}
