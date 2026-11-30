import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { m } from "@/paraglide/messages";
import { sampleMarquee, withMarquee } from "../../../../../.storybook/mocks/marquee";
import { MarqueeAbout } from "../../about/components/marquee-about-page";
import { CatalogUnconfigured } from "../../home/components/catalog-unconfigured-panel";
import { MarqueeFrame } from "./marquee-frame";

/** Marquee's frame (PLAN Task 61): the top mask, the footer with Marquee's wordmark, and the phone's tab bar. */
const meta = {
	title: "Marquee/Shell",
	decorators: [withMarquee],
	parameters: { layout: "fullscreen", app: { route: "/app/marquee" } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** A visitor on the home page (here without a catalogue): Sign in in the top mask, Home current, Marquee's wordmark in the footer, no provider named. */
export const Visitor: Story = {
	render: () => (
		<MarqueeFrame>
			<main className="flex flex-1 flex-col">
				<CatalogUnconfigured />
			</main>
		</MarqueeFrame>
	),
	play: async ({ canvas }) => {
		const header = canvas.getByTestId("marquee-header");
		await expect(within(header).getByTestId("marquee-sign-in-link")).toBeVisible();
		await expect(within(header).getByRole("link", { name: m.marquee_nav_home(), current: "page" })).toBeInTheDocument();
		const footer = canvas.getByTestId("marquee-footer");
		await expect(within(footer).getByText("Marquee")).toBeVisible();
		await expect(footer).not.toHaveTextContent("TMDB");
	},
};

/** A guest: the account menu instead of Sign in. */
export const Guest: Story = {
	parameters: { app: { session: sampleMarquee.guest, route: "/app/marquee" } },
	render: () => (
		<MarqueeFrame>
			<main className="flex flex-1 flex-col">
				<CatalogUnconfigured />
			</main>
		</MarqueeFrame>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByTestId("user-menu")).toBeVisible();
		await expect(canvas.queryByTestId("marquee-sign-in-link")).toBeNull();
	},
};

/** The notice page: the catalogue's source, playback, the ad-blocker's stores, takedowns. */
export const About: Story = {
	parameters: { app: { session: sampleMarquee.viewer, route: "/app/marquee/about" } },
	render: () => (
		<MarqueeFrame>
			<MarqueeAbout />
		</MarqueeFrame>
	),
	play: async ({ canvas }) => {
		const main = canvas.getByTestId("marquee-about");
		await expect(within(main).getByRole("heading", { level: 1, name: m.marquee_about_title() })).toBeVisible();
		await expect(within(main).getAllByRole("link", { name: /uBlock Origin Lite/ })).toHaveLength(4);
	},
};

/** A phone: the tab bar holds the sections, the top mask only the wordmark and the controls. */
export const Phone: Story = {
	globals: { viewport: { value: "mobile1" } },
	render: () => (
		<MarqueeFrame>
			<main className="flex flex-1 flex-col">
				<CatalogUnconfigured />
			</main>
		</MarqueeFrame>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByTestId("marquee-tab-bar")).toBeVisible();
	},
};
