import type { Sky as SkyState } from "../../lib/daylight";
import type { Landform } from "../../lib/terrain/ridges";
import { Ridges } from "./ridge-image";
import { Sky } from "./sky-image";

/** The first light the cards print: alpenglow on the peaks, the sun low on the right. */
const DAWN: SkyState = { phase: "dawn", elevation: 2, sun: { x: 88, y: 4 }, alpenglow: true };

export type OgCardProps = {
	/** The card's language: Devanagari type and its leading apply under `ne`. */
	lang: "en" | "ne";
	/** The page's name, a project's title, or the owner's name on the home card. */
	title: string;
	/** One sentence under it: the page's description, a project's summary. */
	line: string;
	/** Who the site is: the name and role, or the place on the home card. */
	byline: string;
	/** The range is grown from this (a project's art seed, the owner's initials). */
	seed: string;
	/** A project's motif shapes the far crest, as on its cover. */
	landform?: Landform | undefined;
};

/**
 * A page's social card, 1200 × 630 (decision 0343): the range at dawn across the top, as on
 * the first screen, and the page's title, its sentence and the byline on the snow ground under
 * it. `pnpm portfolio:og` renders one per page and language with the site's own CSS and fonts;
 * nothing renders it on a page.
 */
export function OgCard({ lang, title, line, byline, seed, landform }: OgCardProps) {
	return (
		<div lang={lang} className="himal hm-canvas flex h-[630px] w-[1200px] flex-col overflow-clip bg-hm-ground">
			<div className="hm-sky relative h-[250px] shrink-0 overflow-clip" data-phase={DAWN.phase} data-glow="">
				<Sky sky={DAWN} />
				<Ridges seed={seed} landform={landform} />
			</div>
			<div className="flex flex-1 flex-col px-20 pt-11 pb-12">
				<p className="hm-display text-[88px] text-hm-ink leading-none">{title}</p>
				<p className="mt-5 line-clamp-3 max-w-[64rem] text-[28px] text-hm-muted leading-snug">{line}</p>
				<p className="mt-auto pt-4 font-semibold text-[22px] text-hm-ink">{byline}</p>
			</div>
		</div>
	);
}
