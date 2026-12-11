import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { m } from "@/paraglide/messages";
import { DisplaySection } from "./display-section";

/**
 * The account page's text size and motion (decision 0477), as tiles that apply at once. In the
 * app the pick lands on <html data-text-size> and <html data-motion>; here only the tiles change.
 */
const meta = {
	title: "Auth/Account display",
	component: DisplaySection,
	decorators: [
		(Story) => (
			<div className="max-w-2xl">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof DisplaySection>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing chosen yet: the default size, and motion as the device has it. */
export const Default: Story = {
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("radio", { name: m.account_text_size_default() })).toBeChecked();
		await expect(canvas.getByRole("radio", { name: m.account_motion_system() })).toBeChecked();
	},
};

/** A reader who wants larger text and no motion picks each with one click. */
export const Chosen: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole("radio", { name: m.account_text_size_larger() }));
		await userEvent.click(canvas.getByRole("radio", { name: m.account_motion_reduce() }));
		await expect(canvas.getByRole("radio", { name: m.account_text_size_larger() })).toBeChecked();
		await expect(canvas.getByRole("radio", { name: m.account_motion_reduce() })).toBeChecked();
	},
};
