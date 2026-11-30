import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { deletedMessage, useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchFilter } from "@/components/filters/filters";
import { DbScope } from "@/components/layout/db-scope";
import { exampleTasksRows } from "@/features/dev/examples/collection";
import { Demo, ExamplePage } from "@/features/dev/examples/components/example-page";
import { exampleKeys } from "@/features/dev/examples/keys";
import { exampleMutations, exampleTasksQueryOptions } from "@/features/dev/examples/queries";
import type { ExampleTask } from "@/features/dev/examples/schema";
import { EXAMPLE_SEARCH_DEFAULTS, exampleTaskSearchSchema } from "@/features/dev/examples/search";
import { useListQuery } from "@/hooks/use-list-query";
import { staticCrumb } from "@/lib/breadcrumbs";
import { deleteRows } from "@/lib/crud/collection";
import { formatDate } from "@/lib/i18n/intl";
import { loadList } from "@/lib/query";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

/**
 * Recipes for lists (docs/guides/recipes.md): CSV export of what the table
 * shows, delete with an undo toast, and saved views (named search strings).
 *
 * - CSV and saved views are DataTable toolbar features: `exportName` exports the
 *   rows on screen through the columns' `csv` values (src/lib/csv.ts);
 *   `savedViews` keeps named search strings for this table in localStorage.
 * - Undo: the write hook's `optimistic` takes the row out of the list's collection
 *   at once, and its `undo` sends the delete only when the toast closes without
 *   "Undo" (inside <DbScope>, decision 0304). (For undo after the request, soft
 *   delete: a `deleted_at` column, a restore function, and lists that skip deleted rows.)
 */
export const Route = createFileRoute("/dev/examples/list-extras")({
	validateSearch: exampleTaskSearchSchema,
	search: { middlewares: [stripSearchParams(EXAMPLE_SEARCH_DEFAULTS)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context, deps, cause }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { exampleTasksQueryOptions } = await import("@/features/dev/examples/queries");
		return loadList(context.queryClient, exampleTasksQueryOptions(deps), cause);
	},
	staticData: { breadcrumb: staticCrumb(m.examples_extras_title) },
	head: () => privateHead(m.examples_extras_title()),
	component: () => (
		<DbScope>
			<ListExtrasExample />
		</DbScope>
	),
});

const columns = (): DataTableColumn<ExampleTask>[] => [
	{
		id: "title",
		header: m.examples_task,
		cell: (task) => task.title,
		csv: (task) => task.title,
		cellClassName: "font-medium",
	},
	{
		id: "status",
		header: m.examples_status,
		cell: (task) => (task.done ? m.examples_done() : m.examples_open()),
		csv: (task) => (task.done ? m.examples_done() : m.examples_open()),
	},
	{
		id: "created",
		header: m.examples_created,
		hideable: true,
		cell: (task) => formatDate(task.createdAt, { dateStyle: "medium" }),
		csv: (task) => task.createdAt,
	},
];

function ListExtrasExample() {
	const search = Route.useSearch();
	const { data } = useListQuery(exampleTasksQueryOptions(search));
	const collection = useCrudCollection(exampleTasksRows);
	const rows = useLiveRows(collection, data?.items ?? []);
	const remove = useCrudMutation(exampleMutations.delete(), {
		invalidate: [exampleKeys.tasks()],
		optimistic: (ids) => deleteRows(collection, ids),
		undo: (ids) => deletedMessage(collection, ids, (task) => task.title),
	});

	return (
		<ExamplePage slug="list-extras">
			<Demo title={m.examples_extras_table()} note={m.examples_extras_table_note()}>
				<DataTable
					tableId="examples-extras"
					rows={rows}
					columns={columns()}
					getRowId={(task) => task.id}
					getRowLabel={(task) => task.title}
					toolbar={
						<FilterBar values={search} preserve={["sort"]}>
							<SearchFilter
								label={m.examples_search()}
								value={search.q}
								placeholder={m.examples_search_placeholder()}
							/>
						</FilterBar>
					}
					exportName="tasks"
					savedViews
					rowActions={(task) => [
						{
							id: "delete",
							label: m.examples_extras_delete(),
							destructive: true,
							onSelect: () => void remove.mutateAsync([task.id]).catch(() => undefined),
						},
					]}
				/>
			</Demo>
		</ExamplePage>
	);
}
