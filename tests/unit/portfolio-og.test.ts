import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PORTFOLIO_OG_PAGES, PORTFOLIO_OG_PROJECTS } from "@/features/portfolio/constants";
import { OG_SIZE, type OgCardKey, ogCardFile, projectOgImage } from "@/features/portfolio/lib/og-image";
import { locales } from "@/paraglide/runtime";
import { projects } from "../../scripts/lib/portfolio-data/projects/index.ts";

/** Bytes a card may weigh: what a link preview downloads. */
const BUDGET = 150_000;

/** A PNG's pixel size, from its IHDR chunk. */
function pngSize(file: Buffer) {
	expect(file.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
	expect(file.toString("ascii", 12, 16)).toBe("IHDR");
	return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
}

const KEYS: ReadonlyArray<OgCardKey> = [
	...PORTFOLIO_OG_PAGES,
	...PORTFOLIO_OG_PROJECTS.map((slug) => `work/${slug}` as const),
];

describe("the pages' social cards (pnpm portfolio:og, decision 0343)", () => {
	const files = KEYS.flatMap((key) => locales.map((locale) => path.join("public", ogCardFile(key, locale))));

	it("has a card per page and language, 1200 × 630, within the budget", () => {
		for (const file of files) {
			expect(existsSync(file), `${file}: run pnpm portfolio:og`).toBe(true);
			expect(pngSize(readFileSync(file)), file).toEqual(OG_SIZE);
			expect(statSync(file).size, file).toBeLessThanOrEqual(BUDGET);
		}
	});

	it("keeps no card of a page that has none", () => {
		const walk = (dir: string): string[] =>
			readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
				entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
			);
		expect(walk(path.join("public", "portfolio", "og")).sort()).toEqual([...files].sort());
	});

	it("renders the repository's social preview at GitHub's size, under its 1 MB limit (decision 0475)", () => {
		const file = path.join(".github", "readme", "social-preview.png");
		expect(existsSync(file), `${file}: run pnpm portfolio:og social`).toBe(true);
		expect(pngSize(readFileSync(file))).toEqual({ width: 1280, height: 640 });
		expect(statSync(file).size).toBeLessThan(1_000_000);
	});

	it("draws a card for each of the owner's projects, and a newer project shares the work index's", () => {
		expect([...PORTFOLIO_OG_PROJECTS].sort()).toEqual(projects.map((project) => project.slug).sort());
		expect(projectOgImage("taskline", "Taskline").url).toBe("/portfolio/og/work/taskline/en.png");
		expect(projectOgImage("added-later", "Added later").url).toBe("/portfolio/og/work/en.png");
	});
});
