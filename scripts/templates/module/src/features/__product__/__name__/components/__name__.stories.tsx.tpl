import type { Meta, StoryObj } from "@storybook/react-vite";
import { Suspense } from "react";
import { expect, waitFor } from "storybook/test";
import { create__Pascal__ } from "@/functions/__product__/__name__";
import { m } from "@/paraglide/messages";
import { sample__Pascal__Rows } from "../../../../../.storybook/mocks/functions/__product__/__name__";
import { __camel__List } from "../search";
import { __Pascal__View } from "./__name__-page";

/** __Product__'s __Title__ with the mocked functions (.storybook/mocks/functions/__product__/__name__.ts). */
function __Pascal__() {
	return (
		<Suspense>
			<__Pascal__View search={__camel__List.defaults} />
		</Suspense>
	);
}

const meta = {
	title: "__Product__/__Title__",
	component: __Pascal__,
	parameters: { app: { route: "/app/__product__/__name__" } },
} satisfies Meta<typeof __Pascal__>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The caller's rows, newest change first. */
export const Rows: Story = {
	play: async ({ canvas }) => {
		await expect(await canvas.findByRole("heading", { level: 1, name: m.__fullSnake___title() })).toBeVisible();
		await expect(canvas.getByTestId("__full__-list").querySelectorAll("li")).toHaveLength(sample__Pascal__Rows.length);
	},
};

/** A title sends one create, with the id made on the client. */
export const Adds: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(await canvas.findByRole("textbox", { name: m.__fullSnake___field_title() }), "First row");
		await userEvent.click(canvas.getByRole("button", { name: m.__fullSnake___add() }));
		await waitFor(() =>
			expect(create__Pascal__).toHaveBeenCalledWith({
				data: expect.objectContaining({ id: expect.stringMatching(/^[0-9a-f-]{36}$/), title: "First row" }),
			}),
		);
	},
};
