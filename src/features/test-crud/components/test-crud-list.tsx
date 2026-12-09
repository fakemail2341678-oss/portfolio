import { getRouteApi, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { CrudListPage } from "@/components/crud/crud-list-page";
import { deletedMessage, useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import type { RowAction } from "@/components/data-table";
import { useCanAny } from "@/hooks/use-can";
import { useListPage } from "@/hooks/use-list-page";
import { useListQuery } from "@/hooks/use-list-query";
import { deleteRows, updateRows } from "@/lib/crud/collection";
import { m } from "@/paraglide/messages";
import { testCrudRows } from "../collection";
import { testCrudColumns } from "../columns";
import { TestCrudFilterControls, testCrudFilters } from "../filters";
import { testCrudKeys } from "../keys";
import { testCrudListQueryOptions, testCrudMutations, testCrudTagsQueryOptions } from "../queries";
import { TEST_CRUD_SCOPES, type TestCrudListItem } from "../schema";
import { TEST_CRUD_TABLE_ID } from "../search";
import { TestCrudEditDialog } from "./edit-dialog";
import { EditItemLink } from "./masked-link";
import { NewTestCrudButton } from "./test-crud-pending";

const route = getRouteApi("/_admin/admin/test-crud/");

/**
 * /admin/test-crud: the reference list (docs/guides/crud.md). Publishing and
 * deleting change the list's TanStack DB collection, so they show at once on
 * every page and roll back if the server refuses (useCrudMutation, decision 0304);
 * deleting offers Undo instead of a confirm. `?edit=` opens the masked edit dialog.
 */
export function TestCrudList() {
	// `edit` only opens the dialog; the rest is the list's input.
	const { edit, ...search } = route.useSearch();
	// learn:start list
	const list = useListPage({ tableId: TEST_CRUD_TABLE_ID, search, query: testCrudListQueryOptions });
	const { data: tags = [] } = useListQuery(testCrudTagsQueryOptions());
	const canEdit = useCanAny(TEST_CRUD_SCOPES.edit.all, TEST_CRUD_SCOPES.edit.own);

	const collection = useCrudCollection(testCrudRows);
	const remove = useCrudMutation(testCrudMutations.delete(), {
		invalidate: [testCrudKeys.all],
		optimistic: (ids) => deleteRows(collection, ids),
		// No confirm: the rows leave at once, and Undo puts them back before the delete is sent.
		undo: (ids) => deletedMessage(collection, ids, (row) => row.title),
	});
	// learn:end list
	const setStatus = useCrudMutation(testCrudMutations.setStatus(), {
		invalidate: [testCrudKeys.all],
		optimistic: ({ id, status }) =>
			updateRows(collection, [id], (row) => {
				row.status = status;
			}),
	});
	const publish = (row: TestCrudListItem) => {
		const status = row.status === "published" ? "draft" : "published";
		setStatus.mutate(
			{ id: row.id, status },
			{
				onSuccess: () =>
					toast.success(status === "published" ? m.test_crud_toast_published() : m.test_crud_toast_unpublished()),
			},
		);
	};

	// Each action names its permission, or the row says whether this user may (canEdit, an
	// own-records scope): users who may not never see it (the server checks again).
	const rowActions = (row: TestCrudListItem): RowAction[] => [
		{
			id: "edit-dialog",
			label: m.test_crud_edit_in_dialog(),
			hidden: !row.canEdit,
			render: (label) => <EditItemLink id={row.id}>{label}</EditItemLink>,
		},
		{
			id: "edit",
			label: m.crud_edit(),
			hidden: !row.canEdit,
			render: (label) => (
				<Link to="/admin/test-crud/$id" params={{ id: row.id }}>
					{label}
				</Link>
			),
		},
		{
			id: "publish",
			label: row.status === "published" ? m.test_crud_unpublish() : m.test_crud_publish(),
			permission: "test-crud:publish",
			onSelect: () => publish(row),
		},
	];

	return (
		<CrudListPage
			title={m.test_crud_title()}
			description={m.test_crud_admin_description()}
			actions={<NewTestCrudButton />}
			tableId={TEST_CRUD_TABLE_ID}
			list={list}
			collection={collection}
			columns={testCrudColumns}
			getRowLabel={(row) => row.title}
			search={search}
			filters={{ controls: <TestCrudFilterControls search={search} tags={tags} />, ...testCrudFilters.applied(search) }}
			rowActions={rowActions}
			remove={{
				permission: TEST_CRUD_SCOPES.delete.all,
				own: TEST_CRUD_SCOPES.delete.own,
				can: (row) => row.canDelete,
				run: (ids) => remove.mutateAsync(ids),
				undo: true,
			}}
			empty={{
				description: m.test_crud_empty(),
				filtered: m.test_crud_empty_filtered(),
				action: <NewTestCrudButton />,
			}}
			exportName="test-crud"
			savedViews
			data-testid="test-crud-table"
		>
			{edit && canEdit ? <TestCrudEditDialog id={edit} /> : null}
		</CrudListPage>
	);
}
