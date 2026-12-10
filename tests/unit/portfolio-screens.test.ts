import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PORTFOLIO_SCREENS } from "@/features/portfolio/constants";
import {
	NARROW_SCREEN,
	narrowScreenFile,
	SCREEN_SIZE,
	SCREEN_THEMES,
	SCREEN_WIDTHS,
	screenFile,
} from "@/features/portfolio/lib/screens";
import { locales } from "@/paraglide/runtime";
import { projects } from "../../scripts/lib/portfolio-data/projects/index.ts";

/** Bytes a file may weigh: the largest width is what a 2× screen loads in the case study. */
const BUDGET: Record<(typeof SCREEN_WIDTHS)[number], number> = { 720: 60_000, 1440: 160_000 };

/** Bytes a phone-sized file may weigh: fetched only by an install dialog (decision 0469). */
const NARROW_BUDGET = 160_000;

/** A WebP's pixel size, from its first chunk (lossy `VP8 `, lossless `VP8L` or extended `VP8X`). */
function webpSize(file: Buffer) {
	expect(file.toString("ascii", 0, 4)).toBe("RIFF");
	expect(file.toString("ascii", 8, 12)).toBe("WEBP");
	const chunk = file.toString("ascii", 12, 16);
	if (chunk === "VP8 ") return { width: file.readUInt16LE(26) & 0x3fff, height: file.readUInt16LE(28) & 0x3fff };
	if (chunk === "VP8L") {
		const bits = file.readUInt32LE(21);
		return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
	}
	if (chunk === "VP8X") return { width: file.readUIntLE(24, 3) + 1, height: file.readUIntLE(27, 3) + 1 };
	throw new Error(`unknown WebP chunk ${chunk}`);
}

describe("the products' screens (pnpm portfolio:screens, decision 0342)", () => {
	const files = PORTFOLIO_SCREENS.flatMap((screen) =>
		locales.flatMap((locale) =>
			SCREEN_THEMES.flatMap((theme) =>
				SCREEN_WIDTHS.map((width) => ({ width, file: path.join("public", screenFile(screen, locale, theme, width)) })),
			),
		),
	);

	it("has every screen in both languages, both themes and every width", () => {
		expect(files.filter(({ file }) => !existsSync(file)).map(({ file }) => file)).toEqual([]);
	});

	it("saves each at its width, in the frame's 3:2, within its budget", () => {
		for (const { file, width } of files) {
			expect(webpSize(readFileSync(file)), file).toEqual({
				width,
				height: (width * SCREEN_SIZE.height) / SCREEN_SIZE.width,
			});
			expect(statSync(file).size, file).toBeLessThanOrEqual(BUDGET[width]);
		}
	});

	const narrow = PORTFOLIO_SCREENS.flatMap((screen) =>
		locales.flatMap((locale) =>
			SCREEN_THEMES.map((theme) => path.join("public", narrowScreenFile(screen, locale, theme))),
		),
	);

	it("has every screen at a phone's size, at the pixels taken, within its budget (decision 0469)", () => {
		expect(narrow.filter((file) => !existsSync(file))).toEqual([]);
		for (const file of narrow) {
			expect(webpSize(readFileSync(file)), file).toEqual({
				width: NARROW_SCREEN.width * NARROW_SCREEN.scale,
				height: NARROW_SCREEN.height * NARROW_SCREEN.scale,
			});
			expect(statSync(file).size, file).toBeLessThanOrEqual(NARROW_BUDGET);
		}
	});

	it("is shown by the owner's case studies, every screen once", () => {
		const shown = projects.flatMap((project) =>
			project.body.flatMap((block) => (block.kind === "screens" ? block.shots.map((shot) => shot.screen) : [])),
		);
		expect([...shown].sort()).toEqual([...PORTFOLIO_SCREENS].sort());
	});
});
