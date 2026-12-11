import type { CsvColumn } from "@/lib/csv";
import { m } from "@/paraglide/messages";
import type { HabitCheckinExport } from "../types";

/**
 * The columns of Habits' CSV export (Task 55, decision 0481): one row per habit and day
 * checked in, the date as written (`2026-12-11`, which spreadsheets read) and the numbers as
 * numbers. Call it at render time: the headers are the reader's language.
 */
export const habitsCsvColumns = (): Array<CsvColumn<HabitCheckinExport>> => [
	{ header: m.habits_export_day(), value: (row) => row.day },
	{ header: m.habits_export_habit(), value: (row) => row.habit },
	{ header: m.habits_export_count(), value: (row) => row.count },
	{ header: m.habits_export_target(), value: (row) => row.target },
];
