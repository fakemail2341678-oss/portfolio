import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CrudListPage, CrudListPending } from "@/components/crud/crud-list-page";
import { NewButton } from "@/components/crud/new-button";
import { RecordLink } from "@/components/crud/record-link";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { StatusBadge } from "@/components/data-display/status-badge";
import type { DataTableColumn, RowAction } from "@/components/data-table";
import { deleteRows } from "@/lib/crud/collection";
import { formatDateTime, formatNumber } from "@/lib/i18n/intl";
import { localizedValue } from "@/lib/i18n/localized";
import { m } from "@/paraglide/messages";
import { marqueeLinks } from "../../../links";
import { marqueeCollectionRows } from "../../collection";
import { marqueeAdminKeys } from "../../keys";
import { marqueeAdminMutations, marqueeCollectionsQueryOptions } from "../../queries";
import type { AdminCollection } from "../../schema";

const COLLECTIONS_TABLE_ID = "marquee-collections";

const name = (row: AdminCollection) => localizedValue(row.name);

const columns: ReadonlyArray<DataTableColumn<AdminCollection>> = [
	{
		id: "name",
		header: m.marquee_admin_col_name,
		cellClassName: "max-w-80",
		cell: (row) => (
			<RecordLink
				link={{ to: "/admin/marquee/collections/$id", params: { id: row.id } }}
				permission="marquee:curate"
				detail={`/c/${row.slug}`}
			>
				{name(row)}
			</RecordLink>
		),
		csv: (row) => row.name.en,
	},
	{
		id: "state",
		header: m.marquee_admin_col_state,
		cell: (row) => (
			<StatusBadge tone={row.published ? "success" : "neutral"}>
				{row.published ? m.marquee_admin_collection_published() : m.marquee_admin_collection_draft()}
			</StatusBadge>
		),
		csv: (row) => (row.published ? "published" : "draft"),
	},
	{
		id: "count",
		header: m.marquee_admin_col_titles,
		cellClassName: "tabular-nums",
		cell: (row) => formatNumber(row.count),
		csv: (row) => row.count,
	},
	{
		id: "updated",
		header: m.marquee_admin_col_updated,
		hideable: true,
		cellClassName: "whitespace-nowrap text-muted-foreground text-sm",
		cell: (row) => formatDateTime(row.modifiedAt),
		csv: (row) => row.modifiedAt,
	},
];

function NewCollectionButton() {
	return (
		<NewButton to="/admin/marquee/collections/new" permission="marquee:curate">
			{m.marquee_admin_collection_new()}
		</NewButton>
	);
}

export function MarqueeCollectionsPending() {
	return (
		<CrudListPending
			tableId={COLLECTIONS_TABLE_ID}
			title={m.marquee_admin_collections_title()}
			description={m.marquee_admin_collections_description()}
			actions={<NewCollectionButton />}
			columns={columns.length}
		/>
	);
}

/**
 * /admin/marquee/collections (PLAN Task 69, decision 0242): lists of titles the admin puts
 * together. A published one has its page at /app/marquee/c/{slug}, and a rail once the
 * layout places it.
 */
export function MarqueeCollectionsPage() {
	const { data: rows } = useSuspenseQuery(marqueeCollectionsQueryOptions());
	const collection = useCrudCollection(marqueeCollectionRows);
	const remove = useCrudMutation(marqueeAdminMutations.deleteCollections(), {
		invalidate: [marqueeAdminKeys.all],
		optimistic: (ids) => deleteRows(collection, ids),
	});
	const rowActions = (row: AdminCollection): RowAction[] => [
		{
			id: "edit",
			label: m.crud_edit(),
			permission: "marquee:curate",
			render: (label) => (
				<Link to="/admin/marquee/collections/$id" params={{ id: row.id }}>
					{label}
				</Link>
			),
		},
		...(row.published
			? [
					{
						id: "view",
						label: m.marquee_admin_collection_view(),
						render: (label: ReactNode) => <Link {...marqueeLinks.curated(row.slug)}>{label}</Link>,
					},
				]
			: []),
	];
	return (
		<CrudListPage
			title={m.marquee_admin_collections_title()}
			description={m.marquee_admin_collections_description()}
			actions={<NewCollectionButton />}
			tableId={COLLECTIONS_TABLE_ID}
			list={{ rows }}
			collection={collection}
			columns={columns}
			getRowLabel={name}
			rowActions={rowActions}
			remove={{
				permission: "marquee:curate",
				run: (ids) => remove.mutateAsync(ids),
				description: m.marquee_admin_collection_delete_body,
			}}
			empty={{ description: m.marquee_admin_collections_empty(), action: <NewCollectionButton /> }}
			exportName="marquee-collections"
			data-testid="marquee-collections-table"
		/>
	);
}
