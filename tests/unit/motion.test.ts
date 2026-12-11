// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion } from "@/lib/motion";
import { TEXT_SIZES } from "@/lib/stores/preferences";

/**
 * Text size and motion (decision 0477): the reader's choice on <html> and the device's setting
 * both reduce motion, in scripts and in app.css alike.
 */

let deviceReduces = false;
const stubDevice = () =>
	vi.stubGlobal(
		"matchMedia",
		vi.fn((query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" && deviceReduces })),
	);
afterEach(() => {
	vi.unstubAllGlobals();
	deviceReduces = false;
	delete document.documentElement.dataset.motion;
});

describe("prefersReducedMotion", () => {
	it("is false while the reader follows a device that animates", () => {
		stubDevice();
		document.documentElement.dataset.motion = "system";
		expect(prefersReducedMotion()).toBe(false);
	});

	it("follows the device's setting", () => {
		stubDevice();
		deviceReduces = true;
		document.documentElement.dataset.motion = "system";
		expect(prefersReducedMotion()).toBe(true);
	});

	it("reduces when the reader asked, whatever the device says", () => {
		stubDevice();
		document.documentElement.dataset.motion = "reduce";
		expect(prefersReducedMotion()).toBe(true);
	});
});

const css = readFileSync("src/styles/app.css", "utf8");

/** The declarations of the rule whose selectors end with `start` (its first match), sorted. */
const declarationsAfter = (start: string) => {
	const at = css.indexOf(start);
	expect(at, start).toBeGreaterThanOrEqual(0);
	const open = css.indexOf("{", at + start.length);
	const body = css.slice(open + 1, css.indexOf("}", open));
	return body
		.split(";")
		.map((line) => line.trim())
		.filter(Boolean)
		.sort();
};

describe("app.css", () => {
	it("reduces motion under data-motion exactly as under the device's setting", () => {
		const device = declarationsAfter("@media (prefers-reduced-motion: reduce) {\n\t*,\n\t*::before,\n\t*::after");
		const reader = declarationsAfter('html[data-motion="reduce"] *::after');
		expect(device.length).toBeGreaterThan(0);
		expect(reader).toEqual(device);
		expect(css).toContain('html[data-motion="reduce"]::view-transition-group(*)');
	});

	it("scales the root font for every text size but the default, in percent (on top of the browser's)", () => {
		for (const size of TEXT_SIZES.filter((size) => size !== "default")) {
			expect(declarationsAfter(`html[data-text-size="${size}"]`)).toEqual([
				expect.stringMatching(/^font-size: \d+(\.\d+)?%$/),
			]);
		}
	});

	it("teaches Tailwind's motion variants the reader's choice", () => {
		expect(css).toMatch(/@custom-variant motion-reduce \{[\s\S]*?\[data-motion="reduce"\] \*/);
		expect(css).toMatch(/@custom-variant motion-safe \{[\s\S]*?:not\(\[data-motion="reduce"\] \*\)/);
	});
});
