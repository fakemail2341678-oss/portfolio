import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { COVER_MOTIFS } from "../../constants";
import { skyAt } from "../../lib/daylight";
import { demo, withPortfolioCanvas } from "../story-frame";
import { HeroRange } from "./hero-range-image";
import { MountainFrame } from "./mountain-frame";
import { OgCard } from "./og-card";
import { PanoramaBoard } from "./panorama-board";
import { ProjectMountain } from "./project-mountain-image";

/**
 * The generated art (lib/terrain): the hero's range under the sky of each
 * phase of the day in Kathmandu, a project mountain for every motif, and the
 * work index's panorama board. All of it is decorative (aria-hidden).
 */
const meta = {
	title: "Portfolio/Art",
	decorators: [withPortfolioCanvas],
	parameters: { layout: "fullscreen", app: { route: "/" } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** 23 October 2026 in Kathmandu (UTC+5:45), at the given local time. */
const at = (time: string) => skyAt(Date.parse(`2026-10-23T${time}:00+05:45`));

const range = (time: string) => () => <HeroRange seed="AS" sky={at(time)} className="h-[28rem]" />;

export const Dawn: Story = { render: range("06:12") };
export const Day: Story = { render: range("11:00") };
export const Dusk: Story = { render: range("17:20") };
export const Night: Story = { render: range("22:00") };

export const Motifs: Story = {
	parameters: { app: { route: "/work" } },
	render: () => (
		<ul className="hm-container grid grid-cols-2 gap-6 py-10 md:grid-cols-4">
			{COVER_MOTIFS.map((motif) => (
				<li key={motif} className="flex flex-col gap-2">
					<MountainFrame aspect="portrait">
						<ProjectMountain cover={{ motif, glyph: motif.slice(0, 2).toUpperCase(), seed: motif, image: null }} />
					</MountainFrame>
					<p className="hm-meta">{motif}</p>
				</li>
			))}
		</ul>
	),
	play: async ({ canvasElement }) => {
		// Every motif draws its sheets.
		await expect(canvasElement.querySelectorAll(".hm-relief").length).toBe(COVER_MOTIFS.length);
	},
};

export const Panorama: Story = {
	parameters: { app: { route: "/work" } },
	render: () => <PanoramaBoard projects={demo().summaries} />,
};

/** A page's social card (decision 0343) as `pnpm portfolio:og` renders it: a case study's, then a page's in Nepali. */
export const SocialCards: Story = {
	render: () => (
		<div className="flex flex-col items-start gap-6 p-6">
			<OgCard
				lang="en"
				title="Kharcha"
				line="An expense tracker and bill splitter: spending with friends and groups, split any way, balances and settling up, budgets and recurring expenses."
				byline="Amrit Kuikel · Software engineer"
				seed="kharcha"
				landform="waves"
			/>
			<OgCard
				lang="ne"
				title="काम"
				line="सुरुदेखि अन्त्यसम्म बनाइएका उत्पादन, पहिलो स्किमादेखि लन्चको दिनसम्म।"
				byline="अमृत कुइकेल · सफ्टवेयर इन्जिनियर"
				seed="AK"
			/>
		</div>
	),
	play: async ({ canvasElement }) => {
		// Each card draws its range and says its title.
		await expect(canvasElement.querySelectorAll(".hm-relief").length).toBe(2);
		await expect(canvasElement.textContent).toContain("Kharcha");
	},
};
