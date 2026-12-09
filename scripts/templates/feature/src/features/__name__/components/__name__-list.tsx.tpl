import { getRouteApi, Link } from "@tanstack/react-router";
import { CrudListPage } from "@/components/crud/crud-list-page";
import { deletedMessage, useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import type { RowAction } from "@/components/data-table";
import { useListPage } from "@/hooks/use-list-page";
import { deleteRows } from "@/lib/crud/collection";
{{#localized}}
import { localizedValue } from "@/lib/i18n/localized";
{{/localized}}
import { m } from "@/paraglide/messages";
import { __camel__Rows } from "../collection";
import { __camel__Columns } from "../columns";
import { __Pascal__FilterControls, __camel__Filters } from "../filters";
import { __camel__Keys } from "../keys";
import { __camel__ListQueryOptions, __camel__Mutations } from "../queries";
import { __UPPER___SCOPES, type __Pascal__ListItem } from "../schema";
import { __UPPER___TABLE_ID } from "../search";
import { New__Pascal__Button } from "./__name__-pending";

const route = getRouteApi("/_admin/admin/__name__/");

/** /admin/__name__: search, the table with edit and delete (optimistic, undone if refused), pagination. */
export function __Pascal__List() {
	const search = route.useSearch();
	const list = useListPage({ tableId: __UPPER___TABLE_ID, search, query: __camel__ListQueryOptions });

	const collection = useCrudCollection(__camel__Rows);
	const remove = useCrudMutation(__camel__Mutations.delete(), {
		invalidate: [__camel__Keys.all],
		optimistic: (ids) => deleteRows(collection, ids),
		// No confirm: the rows leave at once, and Undo puts them back before the delete is sent.
		undo: (ids) => deletedMessage(collection, ids, (row) => {{#localized}}localizedValue(row.title){{/localized}}{{^localized}}row.title{{/localized}}),
	});
	// Each action names its permission, or the row says whether this user may (canEdit, an
	// own-records scope): users who may not never see it (the server checks again).
	const rowActions = (row: __Pascal__ListItem): RowAction[] => [
		{
			id: "edit",
			label: m.crud_edit(),
			hidden: !row.canEdit,
			render: (label) => (
				<Link to="/admin/__name__/$id" params={{ id: row.id }}>
					{label}
				</Link>
			),
		},
	];

	return (
		<CrudListPage
			title={m.__snake___title()}
			description={m.__snake___admin_description()}
			actions={<New__Pascal__Button />}
			tableId={__UPPER___TABLE_ID}
			list={list}
			collection={collection}
			columns={__camel__Columns}
			getRowLabel={(row) => {{#localized}}localizedValue(row.title){{/localized}}{{^localized}}row.title{{/localized}}}
			search={search}
			filters={{ controls: <__Pascal__FilterControls search={search} />, ...__camel__Filters.applied(search) }}
			rowActions={rowActions}
			remove={{
				permission: __UPPER___SCOPES.delete.all,
				own: __UPPER___SCOPES.delete.own,
				can: (row) => row.canDelete,
				run: (ids) => remove.mutateAsync(ids),
				undo: true,
			}}
			empty={{
				description: m.__snake___empty(),
				filtered: m.__snake___empty_filtered(),
				action: <New__Pascal__Button />,
			}}
			exportName="__name__"
			data-testid="__name__-table"
		/>
	);
}
