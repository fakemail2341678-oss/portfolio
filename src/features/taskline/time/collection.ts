import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { tasklineKeys } from "../keys";
import type { Timesheet } from "../types";
import { type SheetRow, sheetRowsOf } from "./lib/sheet";

/**
 * The caller's week of a workspace as a TanStack DB collection (decision 0324): the rows of
 * the timesheet query. A cell typed in shows at once and goes through its row's queue.
 */
export const timesheetRows = collectionPer((userId: string, ws: string, week: string) =>
	crudCollection<SheetRow>(
		`taskline-timesheet:${userId}:${ws}:${week}`,
		tasklineKeys.timesheet(userId, ws, week),
		(cached) => (cached ? sheetRowsOf(cached as Timesheet) : []),
	),
);
