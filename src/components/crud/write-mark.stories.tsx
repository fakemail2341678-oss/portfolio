import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import type { RowMark } from "@/lib/crud/write-marks";
import { m } from "@/paraglide/messages";
import { WriteMark } from "./write-mark";

/** The write engine's marks on a row (decision 0304): saving, failed with Retry and Discard, and a row being created. */
const meta = {
	title: "Data/Write mark",
	component: WriteMark,
	args: { mark: { state: "saving", created: false } },
} satisfies Meta<typeof WriteMark>;
export default meta;
type Story = StoryObj<typeof meta>;

const retry = fn();
const discard = fn();

/** The server hasn't answered yet (retries included). */
export const Saving: Story = {
	play: async ({ canvasElement }) => {
		await expect(within(canvasElement).getByTestId("write-mark")).toHaveAttribute("data-state", "saving");
	},
};

/** The last try failed: the change is still shown, and the row offers Retry and Discard. */
export const Failed: Story = {
	args: { mark: { state: "failed", created: false, retry, discard } },
	play: async ({ canvasElement, userEvent }) => {
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: m.crud_write_retry() }));
		await expect(retry).toHaveBeenCalledOnce();
		await userEvent.click(canvas.getByRole("button", { name: m.crud_write_discard() }));
		await expect(discard).toHaveBeenCalledOnce();
	},
};

type Item = { id: string; title: string; updatedAt: string };
const items: Item[] = [
	{ id: "new", title: "Created just now", updatedAt: "2026-11-17T10:00:00.000Z" },
	{ id: "1", title: "Being saved", updatedAt: "2026-11-16T09:30:00.000Z" },
	{ id: "2", title: "Not saved", updatedAt: "2026-11-15T08:15:00.000Z" },
	{ id: "3", title: "Saved", updatedAt: "2026-11-14T07:00:00.000Z" },
];
const marks: Record<string, RowMark> = {
	new: { state: "saving", created: true },
	"1": { state: "saving", created: false },
	"2": { state: "failed", created: false, retry, discard },
};
const columns: ReadonlyArray<DataTableColumn<Item>> = [
	{ id: "title", header: () => "Title", cell: (row) => row.title },
	// Only the server knows it: pending while the row is being created.
	{ id: "updated", header: () => "Updated", serverOnly: true, cell: (row) => row.updatedAt.slice(0, 10) },
];

/** The marks in a list: a row being created (its server-only value pending), one saving, one failed, one saved. */
export const InAList: Story = {
	render: () => (
		<DataTable
			tableId="write-marks-story"
			rows={items}
			columns={columns}
			getRowId={(row) => row.id}
			getRowLabel={(row) => row.title}
			rowMark={(row) => marks[row.id]}
		/>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getAllByTestId("write-mark")).toHaveLength(3);
		await expect(canvas.getAllByTestId("pending-value")).toHaveLength(1);
		await expect(canvasElement.querySelector('[data-row-id="2"]')).toHaveAttribute("data-write", "failed");
	},
};
