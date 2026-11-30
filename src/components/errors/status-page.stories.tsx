import type { Meta, StoryObj } from "@storybook/react-vite";
import { Link } from "@tanstack/react-router";
import { expect } from "storybook/test";
import { SectionHome } from "./section-home";
import { StatusPage } from "./status-page";

/** Every failure's page (decision 0308): one component, a variant per failure. */
const meta = {
	title: "Errors/Status page",
	component: StatusPage,
	parameters: { app: { route: "/admin/things" } },
	args: { variant: "internal" },
} satisfies Meta<typeof StatusPage>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Something broke: the reference for support, and Try again. */
export const Internal: Story = {
	args: { variant: "internal", code: "INTERNAL", requestId: "0193b1c2-7f00-7000-8000-000000000001" },
	play: async ({ canvas }) => {
		await expect(canvas.getByText(/0193b1c2/)).toBeVisible();
		await expect(canvas.getByRole("button")).toBeVisible();
	},
};

/** Nobody signed in: Log in, back to this page. */
export const Unauthorized: Story = { args: { variant: "unauthorized" } };

/** The session ended: Sign in again, back to this page. */
export const SessionEnded: Story = { args: { variant: "session-ended" } };

/** Signed in without the permission: Go back. */
export const Forbidden: Story = { args: { variant: "forbidden" } };

/** The record changed meanwhile: Try again. */
export const Conflict: Story = { args: { variant: "conflict" } };

/** Too many calls: wait, then Try again. */
export const RateLimited: Story = { args: { variant: "rate-limited" } };

/** The browser is offline: Try again once it is back. */
export const Offline: Story = { args: { variant: "offline" } };

/** The site is in maintenance (MAINTENANCE_MODE): Try again later. */
export const Maintenance: Story = { args: { variant: "maintenance" } };

/** The admin turned the feature off: Go back. */
export const FeatureOff: Story = { args: { variant: "feature-off" } };

/** In a section of its own: its home link and its heading face. */
export const InASection: Story = {
	render: () => (
		<SectionHome link={<Link to="/admin">Back to the admin</Link>} titleClassName="font-serif text-3xl">
			<StatusPage variant="not-found" />
		</SectionHome>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("link", { name: "Back to the admin" })).toBeVisible();
	},
};
