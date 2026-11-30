import type { Meta, StoryObj } from "@storybook/react-vite";
import { useSearch } from "@tanstack/react-router";
import { expect, waitFor } from "storybook/test";
import { DataTable } from "@/components/data-table";
import { create__Pascal__ } from "@/functions/__name__";
import { m } from "@/paraglide/messages";
import { sample__Pascal__, sample__Pascal__Rows } from "../../../../.storybook/mocks/functions/__name__";
import { __camel__Columns } from "../columns";
import { __UPPER___TABLE_ID } from "../search";
import { __Pascal__Form } from "./__name__-form";

const meta = { title: "__Title__", component: __Pascal__Form } satisfies Meta<typeof __Pascal__Form>;
export default meta;
type Story = StoryObj<typeof meta>;

// ---------------------------------------------------------------------------
// Admin table
// ---------------------------------------------------------------------------

/** The admin list's real columns in the shared DataTable; sort comes from the URL like on the page. */
function TableDemo() {
	const { sort } = useSearch({ strict: false });
	return (
		<DataTable
			tableId={__UPPER___TABLE_ID}
			rows={sample__Pascal__Rows}
			columns={__camel__Columns}
			getRowId={(row) => row.id}
			getRowLabel={(row) => {{#localized}}row.title.en{{/localized}}{{^localized}}row.title{{/localized}}}
			sort={typeof sort === "string" ? sort : "-updated"}
			bulkActions={() => null}
		/>
	);
}

export const Table: Story = {
	parameters: { app: { route: "/admin/__name__" } },
	render: () => <TableDemo />,
};

// ---------------------------------------------------------------------------
// Create / edit form
// ---------------------------------------------------------------------------

export const NewItem: Story = { parameters: { app: { route: "/admin/__name__/new" } } };

export const EditItem: Story = {
	args: { item: sample__Pascal__ },
	parameters: { app: { route: `/admin/__name__/${sample__Pascal__.id}` } },
};

/** Empty submit: every required field reports, the summary takes focus, nothing is saved. */
export const NewItemValidation: Story = {
	parameters: { app: { route: "/admin/__name__/new" } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole("button", { name: m.crud_create() }));
		const summary = await canvas.findByTestId("form-error-summary");
		await expect(summary).toHaveFocus();
		await expect(create__Pascal__).not.toHaveBeenCalled();
	},
};

/** Fill the form like an admin: one request is sent with the fields. */
export const CreatesItem: Story = {
	parameters: { app: { route: "/admin/__name__/new" } },
	play: async ({ canvas, userEvent }) => {
{{#localized}}
		await userEvent.type(
			canvas.getByRole("textbox", {
				name: m.localized_label({ label: m.__snake___field_title(), language: m.language_en() }),
			}),
			"Momo Kitchen Deluxe",
		);
{{/localized}}
{{^localized}}
		await userEvent.type(canvas.getByRole("textbox", { name: m.__snake___field_title() }), "Momo Kitchen Deluxe");
{{/localized}}
{{#public}}
		await expect(canvas.getByLabelText(m.__snake___field_slug())).toHaveValue("momo-kitchen-deluxe");
{{/public}}
{{^localized}}
		await userEvent.type(canvas.getByLabelText(new RegExp(`^${m.__snake___field_summary()}`)), "Dumplings.");
{{/localized}}
		await userEvent.click(canvas.getByRole("button", { name: m.crud_create() }));

		// One JSON request: the fields.
{{#public}}
		// The slug's server check runs first (debounced), so this can take a moment.
{{/public}}
		await waitFor(
			() =>
				expect(create__Pascal__).toHaveBeenCalledWith({
					data: expect.objectContaining({
{{#localized}}
						title: { en: "Momo Kitchen Deluxe", ne: "" },
{{/localized}}
{{^localized}}
						title: "Momo Kitchen Deluxe",
{{/localized}}
{{#public}}
						slug: "momo-kitchen-deluxe",
{{/public}}
{{^localized}}
						summary: "Dumplings.",
{{/localized}}
					}),
				}),
			{ timeout: 3000 },
		);
	},
};
