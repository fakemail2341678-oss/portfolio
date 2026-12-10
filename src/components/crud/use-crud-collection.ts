import { useDbClient, useLiveQuery } from "@tanstack/react-db";
import { useSelector } from "@tanstack/react-store";
import { useMemo } from "react";
import type { CrudCollection, CrudCollectionOptions } from "@/lib/crud/collection";
import { createdIds, markKey, markOf, type RowMark, writeMarks } from "@/lib/crud/write-marks";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";

/**
 * A list's TanStack DB collection (src/lib/crud/collection.ts), from the page's DbClient:
 * what `useCrudMutation`'s `optimistic` changes and what `CrudListPage` shows rows from.
 *
 *   const rows = useCrudCollection(projectRows);
 *   const remove = useCrudMutation(projectMutations.delete(), {
 *     invalidate: [projectKeys.all],
 *     optimistic: (ids) => deleteRows(rows, ids),
 *   });
 *   <CrudListPage collection={rows} … />
 */
// learn:start collection
export function useCrudCollection<Row extends { id: string }>(
	options: CrudCollectionOptions<Row>,
): CrudCollection<Row> {
	const client = useDbClient();
	// The same collection every render: DB keys its subscriptions by it.
	return useMemo(() => client.collection(options), [client, options]);
}
// learn:end collection

// learn:start live-rows
/**
 * The rows Query read (a page, in the server's order), each as the collection has it now:
 * a row changed optimistically shows its change, a deleted one is left out. Rows this tab
 * is creating come first (where a new row shows, decision 0304), until the refetch puts
 * them where the server's order and filters say, which may be another page. Until the
 * collection is ready (the server's render, the first paint) the Query rows themselves
 * render, which are the same rows, so hydration matches.
 */
export function useLiveRows<Row extends { id: string }>(
	collection: CrudCollection<Row>,
	rows: ReadonlyArray<Row>,
): ReadonlyArray<Row>;
/** The server's rows with the collection's pending optimistic changes laid over them. */
export function useLiveRows<Row extends { id: string }>(
	collection: CrudCollection<Row>,
	rows: ReadonlyArray<Row> | undefined,
): ReadonlyArray<Row> | undefined;
/** Without a collection: the rows as they are. */
export function useLiveRows<Row extends { id: string }>(
	collection: CrudCollection<Row>,
	rows: ReadonlyArray<Row> | undefined,
): ReadonlyArray<Row> | undefined {
	const live = useLiveQuery(collection);
	const creating = useSelector(writeMarks, (writes) => createdIds(writes, collection.id), { compare: sameIds });
	if (!rows || !live.isReady) return rows;
	const onPage = new Set(rows.map((row) => row.id));
	const created = creating.flatMap((id) => {
		const row = onPage.has(id) ? undefined : live.state.get(id);
		return row ? [row as Row] : [];
	});
	const current = rows.flatMap((row) => {
		const now = live.state.get(row.id);
		return now ? [now as Row] : [];
	});
	return created.length > 0 ? [...created, ...current] : current;
}

const sameIds = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
	a.length === b.length && a.every((id, index) => id === b[index]);
// learn:end live-rows

/** Each row's write state in a list (`DataTable`'s `rowMark`): saving, or failed with Retry and Discard. */
export function useRowMarks<Row extends { id: string }>(
	collection: CrudCollection<Row> | undefined,
): (row: Row) => RowMark | undefined {
	const writes = useSelector(writeMarks);
	return (row) => (collection && writes.length > 0 ? markOf(writes, markKey(collection.id, row.id)) : undefined);
}

/**
 * The Undo toast's text for deleting `ids` (useCrudMutation's `undo`): the row's name for
 * one ("“X” deleted."), the count for several. Called before the rows leave the collection.
 */
export function deletedMessage<Row extends { id: string }>(
	collection: CrudCollection<Row>,
	ids: ReadonlyArray<string>,
	labelOf: (row: Row) => string,
): string {
	const [only] = ids;
	const row = ids.length === 1 && only ? collection.get(only) : undefined;
	return row
		? m.crud_toast_deleted({ label: labelOf(row as Row) })
		: m.crud_toast_bulk_deleted({ count: formatNumber(ids.length) });
}
