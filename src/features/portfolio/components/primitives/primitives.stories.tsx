import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { m } from "@/paraglide/messages";
import { demo, withPortfolioCanvas } from "../story-frame";
import { ArchivalFigure } from "./archival-image";
import { FigureLines } from "./figure-lines-icon";
import { FittedEmail } from "./fitted-email-link";
import { FittedName } from "./fitted-name-mark";
import { SectionHeading } from "./section-header";
import { ButtonLink, TextLink } from "./text-link";

/** The portfolio's building blocks in the Himal system. */
const meta = {
	title: "Portfolio/Primitives",
	decorators: [withPortfolioCanvas],
	parameters: { layout: "fullscreen", app: { route: "/" } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Display type fitted to its container from the text's own length (no measuring script). */
export const Fitted: Story = {
	render: () => (
		<div className="hm-container flex flex-col gap-10 py-10">
			<div className="@container">
				<FittedName name={demo().profile.name} />
			</div>
			<div className="@container">
				<FittedEmail email={demo().profile.email} />
			</div>
		</div>
	),
};

/**
 * Eczar in Nepali shapes as in Hindi (decision 0343): its Nepali language system has no reph,
 * so without the override "सम्पर्क" prints र् with a visible virama and runs wider.
 */
export const NepaliReph: Story = {
	render: () => (
		<div className="hm-container flex flex-col items-start gap-4 py-10">
			{(["ne", "hi"] as const).map((lang) => (
				<p
					key={lang}
					lang={lang}
					data-testid={`reph-${lang}`}
					className="hm-display text-hm-title"
					// Hindi keeps the display tracking that Nepali drops: compare the shapes alone.
					style={{ letterSpacing: 0 }}
				>
					सम्पर्क जर्नल
				</p>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		await document.fonts.ready;
		const width = (lang: string) =>
			canvasElement.querySelector(`[data-testid="reph-${lang}"]`)?.getBoundingClientRect().width ?? 0;
		await expect(width("ne")).toBeGreaterThan(0);
		await expect(width("ne")).toBe(width("hi"));
	},
};

export const Headings: Story = {
	render: () => (
		<div className="hm-container py-10">
			<SectionHeading id="story-heading" title={m.portfolio_process_heading()} intro={m.portfolio_process_intro()} />
		</div>
	),
};

export const Figures: Story = {
	render: () => (
		<div className="hm-container py-10">
			<FigureLines metrics={demo().profile.impact} />
		</div>
	),
};

export const Links: Story = {
	render: () => (
		<p className="hm-container flex flex-wrap items-center gap-7 py-10">
			<ButtonLink to="/contact">{m.portfolio_hero_contact()}</ButtonLink>
			<TextLink to="/work">{m.portfolio_hero_cta_work()}</TextLink>
		</p>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("link", { name: m.portfolio_hero_contact() })).toBeVisible();
	},
};

/** The archival pictures in the design's two inks; each field prints them in its own. */
export const Archive: Story = {
	render: () => (
		<div className="hm-container grid gap-8 py-10 md:grid-cols-2">
			<ArchivalFigure picture="jonsongLa" sizes="50vw" />
			<div className="hm-field-rhodo p-6">
				<ArchivalFigure picture="valleyMap" aspect="6 / 5" sizes="50vw" />
			</div>
		</div>
	),
};
