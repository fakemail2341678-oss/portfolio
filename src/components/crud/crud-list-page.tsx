import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import {
	type BulkSelection,
	DataTable,
	type DataTableColumn,
	DataTableSkeleton,
	focusAdjacentRow,
	type RowAction,
} from "@/components/data-table";
import { ActiveFilters, ClearFiltersButton } from "@/components/filters/active-filters";
import { FilterBar } from "@/components/filters/filter-bar";
import { Pagination, type PaginationProps } from "@/components/navigation/pagination";
import type { SearchPatch } from "@/components/navigation/search-link";
import { EmptyState } from "@/components/page/empty-state";
import { Page, PageHeader } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import type { Permission } from "@/features/rbac/lib/permissions";
import { useCan, useCanAny } from "@/hooks/use-can";
import { useActionShortcuts } from "@/hooks/use-shortcuts";
import type { CrudCollection } from "@/lib/crud/collection";
import type { FilterChip } from "@/lib/crud/filters";
import type { RowMark } from "@/lib/crud/write-marks";
import { formatNumber } from "@/lib/i18n/intl";
import type { Paged } from "@/lib/list/paging";
import { m } from "@/paraglide/messages";
import { useConfirm } from "../dialogs/use-confirm";
import { useLiveRows, useRowMarks } from "./use-crud-collection";

/** A paginated list (what useListPage returns), or a short list read whole (`rows`, e.g. roles). */
export type CrudList<Row> =
	| { page: Paged<Row> | undefined; busy: boolean; pagination: PaginationProps | null }
	| { rows: ReadonlyArray<Row> };

// learn:start remove
/** Deleting rows: a "Delete" row action, "Delete selected", the confirm and the toasts. */
export type CrudRemove<Row> = {
	permission: Permission;
	/**
	 * An own-records scope's other permission (`test-crud:delete-own`, decision 0444): holding
	 * either offers Delete, on the rows `can` allows (the row's `canDelete`, from the server).
	 */
	own?: Permission;
	/** Deletes after the user confirmed; rejects when it failed (the mutation already said why). */
	run: (ids: string[]) => Promise<unknown>;
	/** Rows that can be deleted (system roles can't); default all. "Delete selected" deletes only these. */
	can?: (row: Row) => boolean;
	/** Selection checkboxes and "Delete selected" (default true). */
	bulk?: boolean;
	/** What deleting means, in the confirm (default "This can't be undone."). */
	description?: () => string;
	/**
	 * The write offers Undo (its useCrudMutation has `undo`, decision 0304): the rows leave at
	 * once with no confirm, and the write's own toast says so and takes it back.
	 */
	undo?: boolean;
};
// learn:end remove

type Props<Row extends { id: string }> = {
	title: string;
	description?: string;
	/** Header buttons: "New …" (render them only for users who may use them). */
	actions?: ReactNode;
	tabs?: ReactNode;
	/** Between the header and the table: a control the whole list depends on (Marquee's kill switch). */
	notice?: ReactNode;
	/** The table's preferences key (hidden columns, page size, saved views). */
	tableId: string;
	list: CrudList<Row>;
	/**
	 * The list's TanStack DB collection (useCrudCollection): its rows show optimistic
	 * writes at once. Every list that writes passes it; a read-only list (the audit log) doesn't.
	 */
	collection?: CrudCollection<Row>;
	columns: ReadonlyArray<DataTableColumn<Row>>;
	getRowLabel: (row: Row) => string;
	/** The list's search from the URL: the sort, and the filter form's values. */
	search?: Readonly<Record<string, unknown>> & { sort?: string };
	/** The filter controls (inside <FilterBar>) and the applied ones (defineFilters' `applied`). */
	filters?: { controls: ReactNode; chips: ReadonlyArray<FilterChip>; clearAll: SearchPatch };
	/** Each row's actions; Delete is added after them when `remove` is given. */
	rowActions?: (row: Row) => RowAction[];
	remove?: CrudRemove<Row>;
	/** More buttons for the selected rows, beside "Delete selected" (resolve reports). */
	bulkActions?: { permission: Permission; render: (selection: BulkSelection) => ReactNode };
	/** Nothing to show: `description` when nothing exists (with `action`), `filtered` when filters hide every row. */
	empty?: { description: string; filtered?: string; action?: ReactNode };
	/** Adds "Export CSV" (columns with `csv`). */
	exportName?: string;
	savedViews?: boolean;
	/** Dialogs over the list (a masked edit dialog). */
	children?: ReactNode;
	"data-testid"?: string;
};

// learn:start entry
/**
 * An admin list page, assembled once (docs/guides/crud.md): the header, the
 * filter bar and its chips, the DataTable with row and bulk actions, pagination,
 * the empty state (nothing yet, or nothing matching) and deleting with a
 * confirm. A feature supplies its columns, filters, actions and texts.
 */
export function CrudListPage<Row extends { id: string }>(props: Props<Row>) {
	const { list, collection } = props;
	const rows = "rows" in list ? list.rows : list.page?.items;
	return collection ? (
		<LiveListView {...props} collection={collection} rows={rows} />
	) : (
		<ListView {...props} rows={rows} />
	);
}

/** The list with each row as its collection has it now (an optimistic change, a row deleted). */
function LiveListView<Row extends { id: string }>({
	collection,
	rows,
	...props
}: ViewProps<Row> & { collection: CrudCollection<Row> }) {
	return <ListView {...props} rows={useLiveRows(collection, rows)} rowMark={useRowMarks(collection)} />;
}
// learn:end entry

type ViewProps<Row extends { id: string }> = Omit<Props<Row>, "collection"> & {
	rows: ReadonlyArray<Row> | undefined;
	/** Each row's write state (a list with a collection). */
	rowMark?: (row: Row) => RowMark | undefined;
};

function ListView<Row extends { id: string }>({
	title,
	description,
	actions,
	tabs,
	notice,
	tableId,
	list,
	columns,
	getRowLabel,
	search,
	filters,
	rowActions,
	remove,
	bulkActions,
	empty,
	exportName,
	savedViews,
	children,
	"data-testid": testId,
	rows,
	rowMark,
}: ViewProps<Row>) {
	// learn:start delete
	const confirm = useConfirm();
	const canDelete = useCanAny(...(remove ? [remove.permission, ...(remove.own ? [remove.own] : [])] : []));
	const canBulk = useCan(...(bulkActions ? [bulkActions.permission] : []));
	const deletes = Boolean(remove && canDelete && remove.bulk !== false);
	const more = Boolean(bulkActions && canBulk);
	const pagination = "rows" in list ? null : list.pagination;

	const askDelete = async (selected: ReadonlyArray<Row>, done?: () => void) => {
		if (!remove || selected.length === 0) return;
		const count = formatNumber(selected.length);
		const label = selected.length === 1 && selected[0] ? getRowLabel(selected[0]) : undefined;
		if (remove.undo) {
			// Undo replaces the confirm, and the write's toast says what was deleted.
			done?.();
			await remove.run(selected.map((row) => row.id)).catch(() => undefined);
			return;
		}
		const confirmed = await confirm({
			destructive: true,
			title: label ? m.crud_delete_title({ label }) : m.crud_bulk_delete_title({ count }),
			description: (remove.description ?? m.crud_delete_body)(),
			confirmLabel: m.crud_delete(),
		});
		if (!confirmed) return;
		done?.();
		try {
			await remove.run(selected.map((row) => row.id));
			toast.success(label ? m.crud_toast_deleted({ label }) : m.crud_toast_bulk_deleted({ count }));
		} catch {
			// useCrudMutation has shown what went wrong (and rolled the rows back).
		}
	};

	const actionsOf = (row: Row): RowAction[] => [
		...(rowActions?.(row) ?? []),
		...(remove && canDelete && (remove.can?.(row) ?? true)
			? [
					{
						id: "delete",
						label: m.crud_delete(),
						destructive: true,
						separated: true,
						onSelect: () => void askDelete([row]),
					} satisfies RowAction,
				]
			: []),
	];
	const filtered = (filters?.chips.length ?? 0) > 0;
	const busy = "rows" in list ? false : list.busy;
	useListShortcuts({
		rows,
		deletable: (row) => Boolean(remove && canDelete && (remove.can?.(row) ?? true)),
		askDelete,
	});
	// learn:end delete

	// learn:start render
	return (
		<Page width="full">
			<PageHeader title={title} description={description} actions={actions} tabs={tabs} />
			{notice}
			{rows ? (
				<>
					<DataTable
						tableId={tableId}
						rows={rows}
						columns={columns}
						getRowId={(row) => row.id}
						getRowLabel={getRowLabel}
						sort={search?.sort}
						busy={busy}
						rowMark={rowMark}
						data-testid={testId}
						toolbar={
							filters && search ? (
								<FilterBar values={search} preserve={["sort", "pageSize"]}>
									{filters.controls}
								</FilterBar>
							) : undefined
						}
						activeFilters={filters ? <ActiveFilters chips={filters.chips} clearAll={filters.clearAll} /> : undefined}
						exportName={exportName}
						savedViews={savedViews}
						bulkActions={
							deletes || more
								? (selection) => (
										<>
											{more ? bulkActions?.render(selection) : null}
											{deletes ? (
												<Button
													variant="destructive"
													size="sm"
													onClick={() =>
														void askDelete(
															rows.filter((row) => selection.ids.includes(row.id) && (remove?.can?.(row) ?? true)),
															selection.clear,
														)
													}
												>
													{m.crud_delete_selected()}
												</Button>
											) : null}
										</>
									)
								: undefined
						}
						rowActions={rowActions || remove ? actionsOf : undefined}
						empty={
							empty ? (
								<EmptyState
									data-testid="empty"
									variant={filtered ? "no-matches" : "empty"}
									description={filtered ? (empty.filtered ?? empty.description) : empty.description}
									primaryAction={
										filtered && filters ? <ClearFiltersButton clearAll={filters.clearAll} /> : empty.action
									}
								/>
							) : undefined
						}
					/>
					{pagination ? <Pagination {...pagination} /> : null}
				</>
			) : (
				<DataTableSkeleton columns={columns.length} rows={8} tableId={tableId} />
			)}
			{children}
		</Page>
	);
	// learn:end render
}

// learn:start shortcuts
const CREATE = 'main [data-shortcut="create"]';

/** The row that holds the focus, if any. */
const focusedRowId = () => document.activeElement?.closest("tr[data-row-id]")?.getAttribute("data-row-id");

/**
 * The key map's list jobs (decision 0311): C follows the page's "New …" (`NewButton`), J and K
 * move between rows, E opens the focused row (its first link: the record's name), Mod+Backspace
 * deletes it through the same confirm as its menu.
 */
function useListShortcuts<Row extends { id: string }>({
	rows,
	deletable,
	askDelete,
}: {
	rows: ReadonlyArray<Row> | undefined;
	deletable: (row: Row) => boolean;
	askDelete: (rows: ReadonlyArray<Row>) => Promise<void>;
}) {
	// Whether the page shows a "New …" the user may follow: known after the render that drew it.
	const [creatable, setCreatable] = useState(false);
	useEffect(() => setCreatable(document.querySelector(CREATE) !== null));
	const focused = () => rows?.find((row) => row.id === focusedRowId());
	const scope = () => document.querySelector("main") ?? document;
	useActionShortcuts({
		create: creatable ? () => document.querySelector<HTMLElement>(CREATE)?.click() : undefined,
		next: rows?.length ? () => focusAdjacentRow(scope(), "next") : undefined,
		previous: rows?.length ? () => focusAdjacentRow(scope(), "previous") : undefined,
		edit: rows?.length
			? () => document.activeElement?.closest("tr[data-row-id]")?.querySelector<HTMLElement>("a[href]")?.click()
			: undefined,
		delete: rows?.some(deletable)
			? () => {
					const row = focused();
					if (row && deletable(row)) void askDelete([row]);
				}
			: undefined,
	});
}
// learn:end shortcuts

/** A list route's pendingComponent: the same header and a table skeleton of the same width. */
export function CrudListPending({
	title,
	description,
	actions,
	columns,
	tableId,
}: {
	title: string;
	description?: string;
	actions?: ReactNode;
	/** How many columns the table has (its skeleton's width). */
	columns: number;
	/** The list's `tableId`: the skeleton's rows take the table's own density. */
	tableId?: string;
}) {
	return (
		<Page width="full">
			<PageHeader title={title} description={description} actions={actions} />
			<DataTableSkeleton columns={columns} rows={8} tableId={tableId} />
		</Page>
	);
}
