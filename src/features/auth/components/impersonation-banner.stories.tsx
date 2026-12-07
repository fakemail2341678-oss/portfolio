import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { m } from "@/paraglide/messages";
import { sampleUser } from "../../../../.storybook/mocks/data";
import { ImpersonationBanner } from "./impersonation-banner";

const meta = {
	title: "Auth/Impersonation banner",
	component: ImpersonationBanner,
	parameters: { layout: "fullscreen", app: { session: { ...sampleUser, impersonatedBy: "admin-1" } } },
} satisfies Meta<typeof ImpersonationBanner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Impersonating: Story = {
	play: async ({ canvas }) => {
		await expect(canvas.getByText(m.impersonation_banner({ name: "Sita", email: "sita@example.com" }))).toBeVisible();
		// Leaving reloads the page (not possible in a story); the e2e account flow clicks it. The button is
		// the disabled fallback until its lazily loaded code is in.
		await waitFor(() => expect(canvas.getByRole("button", { name: m.impersonation_stop() })).toBeEnabled(), {
			timeout: 10_000,
		});
	},
};
