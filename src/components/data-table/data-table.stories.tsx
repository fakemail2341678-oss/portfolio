import type { Meta, StoryObj } from "@storybook/react-vite";
import { useSearch } from "@tanstack/react-router";
import { expect, fn, waitFor, within } from "storybook/test";
import { Pagination } from "@/components/navigation/pagination";
import { EmptyState } from "@/components/page/empty-state";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { DataTable, type DataTableColumn } from "./data-table";
import { DataTableSkeleton } from "./data-table-skeleton";

type Person = { id: string; name: string; city: string; age: number };

const people: Person[] = [
	{ id: "1", name: "Sita", city: "Kathmandu", age: 31 },
	{ id: "2", name: "Ram", city: "Pokhara", age: 27 },
	{ id: "3", name: "Gita", city: "Lalitpur", age: 45 },
];

const columns: ReadonlyArray<DataTableColumn<Person>> = [
	{ id: "name", header: () => "Name", sort: "name", cell: (row) => row.name, csv: (row) => row.name },
	{ id: "city", header: () => "City", hideable: true, cell: (row) => row.city, csv: (row) => row.city },
	{
		id: "age",
		header: () => "Age",
		sort: "age",
		hideable: true,
		cellClassName: "tabular-nums",
		cell: (row) => row.age,
		csv: (row) => row.age,
	},
];

const many: Person[] = Array.from({ length: 24 }, (_, index) => ({
	id: String(index + 1),
	name: `Person ${index + 1}`,
	city: ["Kathmandu", "Pokhara", "Lalitpur", "Biratnagar"][index % 4] ?? "",
	age: 20 + ((index * 7) % 40),
}));

const onBulkDelete = fn();
const onEdit = fn();
const onPromote = fn();

/** Reads `?sort=` from the story router's URL, like a real route's validateSearch would. */
function PeopleTable({ rows = people }: { rows?: Person[] }) {
	const { sort } = useSearch({ strict: false });
	return (
		<div className="flex flex-col gap-3">
			<DataTable
				tableId="story-people"
				rows={rows}
				columns={columns}
				getRowId={(row) => row.id}
				getRowLabel={(row) => row.name}
				sort={typeof sort === "string" ? sort : undefined}
				bulkActions={({ ids, clear }) => (
					<Button
						variant="destructive"
						size="sm"
						onClick={() => {
							onBulkDelete(ids);
							clear();
						}}
					>
						Delete selected
					</Button>
				)}
				rowActions={(row) => [
					{ id: "edit", label: "Edit", onSelect: () => onEdit(row.id) },
					// Needs a permission the story's visitor doesn't hold: never offered.
					{ id: "promote", label: "Make admin", permission: "users:update", onSelect: () => onPromote(row.id) },
					{ id: "delete", label: "Delete", destructive: true, separated: true, onSelect: () => onBulkDelete([row.id]) },
				]}
				exportName="people"
				savedViews
				empty={<EmptyState variant="no-matches" description="No people match." data-testid="empty" />}
			/>
		</div>
	);
}

const meta = {
	title: "Data/DataTable",
	component: PeopleTable,
	parameters: { app: { route: "/admin/people" } },
} satisfies Meta<typeof PeopleTable>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Select all -> the bulk bar acts on exactly the selected ids, then clears. */
export const Selection: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole("checkbox", { name: m.table_select_all() }));
		await expect(canvas.getByTestId("bulk-bar")).toHaveTextContent(m.table_selected({ count: formatNumber(3) }));
		await userEvent.click(canvas.getByRole("checkbox", { name: m.table_select_row({ label: "Ram" }) }));
		await userEvent.click(canvas.getByRole("button", { name: "Delete selected" }));
		await expect(onBulkDelete).toHaveBeenCalledWith(["1", "3"]);
		await expect(canvas.queryByTestId("bulk-bar")).toBeNull();
	},
};

/** Sorting is a link that changes ?sort= (ascending first, then descending). */
export const Sorting: Story = {
	play: async ({ canvas, userEvent }) => {
		const header = () => canvas.getByRole("columnheader", { name: /Name/ });
		await expect(header()).toHaveAttribute("aria-sort", "none");
		await userEvent.click(canvas.getByRole("link", { name: /Name/ }));
		await waitFor(() => expect(header()).toHaveAttribute("aria-sort", "ascending"));
		await userEvent.click(canvas.getByRole("link", { name: /Name/ }));
		await waitFor(() => expect(header()).toHaveAttribute("aria-sort", "descending"));
	},
};

/** The "…" menu lists the actions this user may run: "Make admin" needs users:update, so it isn't there. */
export const RowActions: Story = {
	play: async ({ canvas, userEvent, canvasElement }) => {
		await userEvent.click(canvas.getByRole("button", { name: m.table_row_actions({ label: "Gita" }) }));
		const menu = within(canvasElement.ownerDocument.body);
		await expect(menu.queryByRole("menuitem", { name: "Make admin" })).toBeNull();
		await userEvent.click(await menu.findByRole("menuitem", { name: "Edit" }));
		await expect(onEdit).toHaveBeenCalledWith("3");
	},
};

/** Right-clicking a row opens the same actions. */
export const ContextMenu: Story = {
	play: async ({ canvas, userEvent, canvasElement }) => {
		await userEvent.pointer({ keys: "[MouseRight]", target: canvas.getByRole("cell", { name: "Sita" }) });
		const menu = within(canvasElement.ownerDocument.body);
		await userEvent.click(await menu.findByRole("menuitem", { name: "Edit" }));
		await expect(onEdit).toHaveBeenCalledWith("1");
	},
};

/** The toolbar's View menu hides a column (saved per table in the preferences cookie). */
export const ColumnsMenu: Story = {
	play: async ({ canvas, userEvent, canvasElement }) => {
		await userEvent.click(canvas.getByRole("button", { name: m.table_view() }));
		const menu = within(canvasElement.ownerDocument.body);
		await userEvent.click(await menu.findByRole("menuitemcheckbox", { name: "City" }));
		await waitFor(() => expect(canvas.queryByRole("columnheader", { name: "City" })).toBeNull());
		await userEvent.keyboard("{Escape}");
	},
};

/** Saved views: the current search string under a name, kept in this browser. */
export const SavedViews: Story = {
	parameters: { app: { route: "/admin/people?sort=-age" } },
	play: async ({ canvas, userEvent, canvasElement }) => {
		window.localStorage.removeItem("views:story-people");
		await userEvent.click(canvas.getByTestId("saved-views"));
		const popover = within(canvasElement.ownerDocument.body);
		await userEvent.type(await popover.findByLabelText(m.table_view_name()), "Oldest first");
		await userEvent.click(popover.getByRole("button", { name: m.table_view_save() }));
		await expect(await popover.findByRole("button", { name: "Oldest first" })).toHaveAttribute("aria-current", "true");
		await userEvent.keyboard("{Escape}");
		window.localStorage.removeItem("views:story-people");
	},
};

/** Long pages scroll inside the frame under a sticky header; phones keep the first column pinned. */
export const LongPage: Story = { args: { rows: many } };

/** Hidden columns come from the saved table preferences (server-rendered the same way). */
export const HiddenColumn: Story = {
	parameters: {
		app: { route: "/admin/people", preferences: { tables: { "story-people": { hiddenColumns: ["city"] } } } },
	},
	play: async ({ canvas }) => {
		await expect(canvas.queryByRole("columnheader", { name: "City" })).toBeNull();
	},
};

/** The View menu's density: this table's rows only, kept per table like its columns. */
export const DensityMenu: Story = {
	play: async ({ canvas, userEvent, canvasElement }) => {
		const frame = canvas.getByRole("table").parentElement;
		await expect(frame).toHaveAttribute("data-table-density", "comfortable");
		await userEvent.click(canvas.getByRole("button", { name: m.table_view() }));
		const menu = within(canvasElement.ownerDocument.body);
		await userEvent.click(await menu.findByRole("menuitemradio", { name: m.table_density_compact() }));
		await waitFor(() => expect(frame).toHaveAttribute("data-table-density", "compact"));
		await userEvent.click(await menu.findByRole("menuitemradio", { name: m.table_density_comfortable() }));
		await waitFor(() => expect(frame).toHaveAttribute("data-table-density", "comfortable"));
		await userEvent.keyboard("{Escape}");
	},
};

/** A compact table from the saved preferences: the server renders the same rows. */
export const Compact: Story = {
	args: { rows: many.slice(0, 8) },
	parameters: {
		app: { route: "/admin/people", preferences: { tables: { "story-people": { density: "compact" } } } },
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("table").parentElement).toHaveAttribute("data-table-density", "compact");
	},
};

/** Up and Down move to the same control in the next row; Home and End to the first and last. */
export const KeyboardRows: Story = {
	play: async ({ canvas, userEvent }) => {
		const select = (name: string) => canvas.getByRole("checkbox", { name: m.table_select_row({ label: name }) });
		select("Sita").focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect(select("Ram")).toHaveFocus();
		await userEvent.keyboard("{End}");
		await expect(select("Gita")).toHaveFocus();
		await userEvent.keyboard("{ArrowUp}");
		await expect(select("Ram")).toHaveFocus();
		await userEvent.keyboard("{Home}");
		await expect(select("Sita")).toHaveFocus();
		// A menu button keeps its own keys: Down opens its menu.
		const actions = canvas.getByRole("button", { name: m.table_row_actions({ label: "Sita" }) });
		actions.focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect(actions).toHaveAttribute("aria-expanded", "true");
		await userEvent.keyboard("{Escape}");
	},
};

export const Empty: Story = { args: { rows: [] } };

/** The skeleton is the same table: header height, row padding and a row's control height. */
export const Loading: Story = { render: () => <DataTableSkeleton columns={4} rows={5} /> };

/** The skeleton's header and rows are as tall as the real table's, in both densities: nothing moves when the rows arrive. */
export const SkeletonMatchesRows: Story = {
	render: () => (
		<div className="flex flex-col gap-6">
			<PeopleTable />
			<DataTableSkeleton columns={5} rows={3} tableId="story-people" />
		</div>
	),
	play: async ({ canvas, canvasElement, userEvent }) => {
		const heights = () => {
			const real = canvas.getByRole("table");
			const skeleton = canvas.getByTestId("table-skeleton").querySelector("table");
			const rowsOf = (table: Element | null) =>
				[...(table?.querySelectorAll("tr") ?? [])].map((row) => row.getBoundingClientRect().height);
			return { real: rowsOf(real), skeleton: rowsOf(skeleton) };
		};
		await expect(heights().skeleton).toEqual(heights().real);
		await userEvent.click(canvas.getByRole("button", { name: m.table_view() }));
		const menu = within(canvasElement.ownerDocument.body);
		await userEvent.click(await menu.findByRole("menuitemradio", { name: m.table_density_compact() }));
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(heights().skeleton).toEqual(heights().real));
		await expect(heights().real[1]).toBeLessThan(48);
	},
};

/** A compact table's skeleton takes the table's own density. */
export const LoadingCompact: Story = {
	parameters: {
		app: { route: "/admin/people", preferences: { tables: { "story-people": { density: "compact" } } } },
	},
	render: () => <DataTableSkeleton columns={4} rows={5} tableId="story-people" />,
	play: async ({ canvas }) => {
		await expect(canvas.getByTestId("table-skeleton")).toHaveAttribute("data-table-density", "compact");
	},
};

export const PaginationAdmin: Story = {
	parameters: { app: { route: "/admin/people?page=2" } },
	render: () => (
		<Pagination
			page={2}
			pageCount={5}
			total={93}
			pageSize={{ value: 20, options: [10, 20, 50, 100], onChange: fn() }}
		/>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("link", { name: m.pagination_previous() })).toHaveAttribute("rel", "prev");
		await expect(canvas.getByRole("link", { name: m.pagination_first() })).toHaveAttribute(
			"href",
			expect.stringMatching(/\/admin\/people\?page=1$/),
		);
		await expect(canvas.getByRole("link", { name: m.pagination_last() })).toHaveAttribute(
			"href",
			expect.stringMatching(/\/admin\/people\?page=5$/),
		);
		await expect(canvas.getByRole("link", { name: m.pagination_next() })).toHaveAttribute(
			"href",
			expect.stringMatching(/\/admin\/people\?page=3$/),
		);
	},
};

/** The last page: Next and Last are plain text. */
export const PaginationLastPage: Story = {
	parameters: { app: { route: "/admin/people?page=5" } },
	render: () => <Pagination page={5} pageCount={5} total={93} />,
	play: async ({ canvas }) => {
		await expect(canvas.queryByRole("link", { name: m.pagination_next() })).toBeNull();
		await expect(canvas.getByText(m.pagination_last())).toHaveAttribute("aria-disabled", "true");
	},
};

/** Two pages: no First and Last, Previous and Next say it all. */
export const PaginationTwoPages: Story = {
	render: () => <Pagination page={1} pageCount={2} />,
	play: async ({ canvas }) => {
		await expect(canvas.queryByText(m.pagination_first())).toBeNull();
		await expect(canvas.queryByText(m.pagination_last())).toBeNull();
	},
};

/** First page: "Previous" is plain text, not a dead link. */
export const PaginationPublicFirstPage: Story = {
	render: () => <Pagination page={1} pageCount={3} layout="center" hideWhenSingle />,
	play: async ({ canvas }) => {
		await expect(canvas.queryByRole("link", { name: m.pagination_previous() })).toBeNull();
		await expect(canvas.getByText(m.pagination_previous())).toHaveAttribute("aria-disabled", "true");
	},
};
