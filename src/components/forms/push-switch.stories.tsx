import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { m } from "@/paraglide/messages";
import { PushSwitch } from "./push-switch";

/**
 * Push on this device (decision 0380), as a product's notification settings show it. Nothing
 * here turns push on: that asks the browser's permission, which a story can't answer.
 */
const meta = {
	title: "Forms/Push switch",
	component: PushSwitch,
	args: {
		worker: "/app/storybook/sw.js",
		settings: { key: `B${"A".repeat(86)}`, endpoints: [] },
		onAdd: fn(async () => undefined),
		onRemove: fn(async () => undefined),
		className: "max-w-prose rounded-lg border px-4 py-3",
	},
} satisfies Meta<typeof PushSwitch>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Once the browser has been read, the switch says what this device can do; it is off here. */
export const Default: Story = {
	play: async ({ canvas }) => {
		const toggle = canvas.getByRole("switch", { name: m.push_label() });
		await waitFor(() =>
			expect(canvas.getByTestId("push-switch").querySelector("[data-status]")).not.toHaveAttribute(
				"data-status",
				"checking",
			),
		);
		await expect(toggle).not.toBeChecked();
	},
};

/** Without the server's key (push not set up, or a guest) there is nothing to show. */
export const NotOffered: Story = {
	args: { settings: { key: null, endpoints: [] } },
	play: async ({ canvas }) => {
		await expect(canvas.queryByTestId("push-switch")).toBeNull();
	},
};
