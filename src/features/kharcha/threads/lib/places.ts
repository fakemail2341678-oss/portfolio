import type { DbClient } from "@tanstack/react-db";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { type CrudCollection, deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { expenseDetailRows } from "../../expenses/collection";
import { kharchaKeys } from "../../keys";
import { spendRows } from "../../spend/collection";
import type { ExpenseDetail, SpendItem, SpendRow, ThreadItem } from "../../types";
import { friendThreadRows, groupThreadRows } from "../collection";

/**
 * Where a change of the caller's shows before the server answers (PLAN 15.6, decisions 0305
 * and 0328): the threads it belongs in, Spend's rows and the expense's page or panel, each
 * only when a page has read it (a collection nobody reads would hold a line no page shows).
 * Called inside a write's `optimistic` change, so DB drops it all if the server refuses.
 */
export type Places = { db: DbClient; queryClient: QueryClient; userId: string; me: string };

/** Who a line is between: its group, or the people on it outside groups. */
export type LineScope = { groupId: string | null; people: ReadonlyArray<string> };

const read = (places: Places, queryKey: QueryKey) => places.queryClient.getQueriesData({ queryKey }).length > 0;

/** The threads a line shows in, of those read: its group's, else the thread with each other person on it. */
export function threadsOf({ groupId, people }: LineScope, places: Places): CrudCollection<ThreadItem>[] {
	const { db, userId, me } = places;
	if (groupId) {
		return read(places, kharchaKeys.groupThread(userId, groupId))
			? [db.collection(groupThreadRows(userId, groupId))]
			: [];
	}
	return [...new Set(people)]
		.filter((person) => person !== me && read(places, kharchaKeys.friendThread(userId, person)))
		.map((person) => db.collection(friendThreadRows(userId, person)));
}

/** A line made or changed: at the end of each thread it belongs in, or in place where it is. */
export function showLine(places: Places, scope: LineScope, line: ThreadItem, kind: "create" | "update"): void {
	for (const lines of threadsOf(scope, places)) {
		if (kind === "create") {
			insertRows(lines, [line]);
		} else {
			updateRows(lines, [line.id], (row) => {
				// An edit keeps when the line was written; the rest is the new line.
				Object.assign(row, { ...line, at: row.at });
			});
		}
	}
}

/** Lines gone from each thread they were in (to the trash, a deleted comment). */
export function dropLines(places: Places, scope: LineScope, ids: ReadonlyArray<string>): void {
	for (const lines of threadsOf(scope, places)) deleteRows(lines, ids);
}

/** Spend's rows, when a page of Spend was read. */
const spendOf = (places: Places) =>
	read(places, kharchaKeys.spends(places.userId)) ? places.db.collection(spendRows(places.userId)) : null;

/**
 * An expense made or changed, on Spend: a new one at the top of the page, "saving", until the
 * refetch places it (0304); an edit in place, keeping the fixes only the server decides.
 */
export function showSpend(places: Places, row: SpendRow, kind: "create" | "update"): void {
	const spend = spendOf(places);
	if (!spend) return;
	if (kind === "create") {
		insertRows(spend, [{ source: "expense", ...row }]);
		return;
	}
	updateRows(spend, [row.id], (item) => {
		if (item.source === "expense") Object.assign(item, { ...row, fixes: item.fixes });
	});
}

/** Spend's rows changed in place (a bulk change), or gone (to the trash). */
export function changeSpend(places: Places, ids: ReadonlyArray<string>, change: (item: SpendItem) => void): void {
	const spend = spendOf(places);
	if (spend) updateRows(spend, ids, change);
}

export function dropSpend(places: Places, ids: ReadonlyArray<string>): void {
	const spend = spendOf(places);
	if (spend) deleteRows(spend, ids);
}

/** The expense's page or panel, when one was read, changed in place. */
export function changeExpense(places: Places, expenseId: string, change: (expense: ExpenseDetail) => void): void {
	if (!read(places, kharchaKeys.expense(places.userId, expenseId))) return;
	updateRows(places.db.collection(expenseDetailRows(places.userId)), [expenseId], change);
}
