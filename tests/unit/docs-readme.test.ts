import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The repository's front pages on GitHub (decision 0475). */
const PAGES = ["README.md", "CONTRIBUTING.md"];

/** A page's local targets: Markdown links and pictures, and HTML `src` and `href`, without a #fragment. */
function localTargets(markdown: string) {
	const prose = markdown.replace(/```[\s\S]*?```/g, "");
	const targets = [
		...[...prose.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1] ?? ""),
		...[...prose.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((match) => match[1] ?? ""),
	];
	return targets
		.filter((target) => !/^(?:[a-z]+:|#)/i.test(target))
		.map((target) => decodeURIComponent(target.split("#")[0] ?? ""));
}

describe("the repository's front pages (decision 0475)", () => {
	for (const page of PAGES) {
		it(`${page}: every local link and picture is there`, () => {
			const targets = localTargets(readFileSync(page, "utf8"));
			expect(targets.length, `${page}: no local link read`).toBeGreaterThan(0);
			const missing = targets.filter((target) => !existsSync(path.join(path.dirname(page), target)));
			expect(missing, `${page} links to files that are not in the repository`).toEqual([]);
		});
	}

	// A stripped project keeps this test and drops the tour with its lines: it checks the GIFs the README still shows.
	it("a GIF the README shows loops, moves and weighs at most 1 MB (`pnpm portfolio:screens --gif`)", () => {
		const graphicControl = Buffer.from([0x21, 0xf9, 0x04]);
		for (const file of localTargets(readFileSync("README.md", "utf8")).filter((target) => target.endsWith(".gif"))) {
			const gif = readFileSync(file);
			expect(gif.toString("ascii", 0, 6), file).toBe("GIF89a");
			expect(gif.includes(Buffer.from("NETSCAPE2.0")), `${file} loops`).toBe(true);
			let frames = 0;
			for (let at = gif.indexOf(graphicControl); at !== -1; at = gif.indexOf(graphicControl, at + 1)) frames++;
			expect(frames, `${file}: an animation, not a still`).toBeGreaterThan(20);
			expect(gif.length, `${file}: the README loads it before any other picture`).toBeLessThanOrEqual(1_000_000);
		}
	});

	it("the package is named for this repository, not the template it started from", () => {
		const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { name: string };
		expect(pkg.name).not.toBe("start-template");
	});
});
