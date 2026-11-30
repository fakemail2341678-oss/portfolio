import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { demo, withPortfolioCanvas } from "../story-frame";
import { CaseStudyBody } from "./case-study-body-section";
import { CaseStudyHero } from "./case-study-hero";
import { FactSheet } from "./fact-sheet";
import { NextProject } from "./next-project-link";

/** The building blocks of a case study page, on Taskline's case study. */
const meta = {
	title: "Portfolio/Case study",
	decorators: [withPortfolioCanvas],
	parameters: { layout: "fullscreen", app: { route: "/work/taskline" } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const taskline = () => {
	const { projects } = demo();
	const project = projects.find((each) => each.slug === "taskline");
	if (!project) throw new Error("demo project missing");
	return project;
};

export const Hero: Story = {
	render: () => <CaseStudyHero project={taskline()} />,
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("heading", { level: 1, name: "Taskline" })).toBeVisible();
	},
};

export const Facts: Story = {
	render: () => (
		<div className="hm-container max-w-sm py-12">
			<FactSheet project={taskline()} />
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByText(m.portfolio_case_role())).toBeVisible();
	},
};

/** Every block kind: chapters, the architecture strata, code, quote, the products' screens, a gallery (a plate where no picture is uploaded). */
export const Story_: Story = {
	name: "Story blocks",
	render: () => (
		<div className="hm-container py-12">
			<CaseStudyBody blocks={demo().everyBlock} gallery={[]} cover={taskline().cover} />
		</div>
	),
	play: async ({ canvas, canvasElement }) => {
		await expect(canvas.getByText(m.portfolio_architecture_flows())).toBeInTheDocument();
		await expect(canvas.getByText(/export const fixture/)).toBeInTheDocument();
		// A product's screen in the page's language, and the gallery's plate.
		await expect(canvasElement.querySelector(`img[src*="/taskline-board/${getLocale()}-"]`)).not.toBeNull();
		await expect(canvasElement.querySelectorAll("ul > li > figure")).toHaveLength(4);
	},
};

export const Next: Story = {
	render: () => {
		const { summaries } = demo();
		const next = summaries[1];
		if (!next) throw new Error("demo project missing");
		return <NextProject next={next} />;
	},
};
