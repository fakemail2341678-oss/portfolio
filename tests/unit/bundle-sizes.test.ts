import { describe, expect, it } from "vitest";
import {
	BUNDLE_COMMENT_MARKER,
	type BundleSizes,
	bundleComment,
	parseBundleSizes,
} from "../../scripts/lib/bundle-sizes";

/**
 * The pull request's bundle-size comment (decision 0483): `check-bundle.ts --json` on the base and
 * the head, rendered by bundle-comment.yml. The JSON comes from a run that may hold a fork's code,
 * so the parser keeps only sizes and names it can trust.
 */
const sizes = (overrides: Partial<BundleSizes> = {}): BundleSizes => ({
	entry: 271.3,
	routes: { "/_site/": 12.4, "/_admin/admin/test-crud/": 367.3, "/_site/work/$slug": 20 },
	fonts: { "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2": 47.1 },
	budgets: { entry: 280, route: 370, font: 150 },
	...overrides,
});

describe("parseBundleSizes", () => {
	it("reads what check-bundle.ts writes", () => {
		expect(parseBundleSizes(JSON.stringify(sizes()))).toEqual(sizes());
	});

	it("refuses text that isn't a sizes file", () => {
		expect(parseBundleSizes("not json")).toBeUndefined();
		expect(parseBundleSizes("null")).toBeUndefined();
		expect(parseBundleSizes(JSON.stringify({ ...sizes(), entry: "271" }))).toBeUndefined();
		expect(parseBundleSizes(JSON.stringify({ ...sizes(), budgets: { entry: 280 } }))).toBeUndefined();
	});

	it("drops names that could change the Markdown and sizes that aren't numbers", () => {
		const parsed = parseBundleSizes(
			JSON.stringify(
				sizes({
					routes: {
						"/_site/": 12.4,
						"`x` | [link](https://example.com)": 1,
						"/a b": 1,
						"/_site/about": Number.NaN,
						"/_site/journal": -1,
						"/_site/work/": "12" as unknown as number,
					},
				}),
			),
		);
		expect(parsed?.routes).toEqual({ "/_site/": 12.4 });
	});
});

describe("bundleComment", () => {
	it("starts with the marker and shows every page's JavaScript with its change", () => {
		const comment = bundleComment(sizes(), sizes({ entry: 272.5 }), { base: "a".repeat(40), head: "b".repeat(40) });
		expect(comment.startsWith(BUNDLE_COMMENT_MARKER)).toBe(true);
		expect(comment).toContain("| Every page's JavaScript (budget 280 kB) | 271.3 kB | 272.5 kB | +1.2 kB (+0.4%) |");
		expect(comment).toContain("(`aaaaaaa`)");
		expect(comment).toContain("No route changed by 0.1 kB or more.");
		expect(comment).not.toContain("Preloaded fonts");
	});

	it("lists changed, new and removed routes, the largest change first, and marks one over budget", () => {
		const head = sizes({
			routes: { "/_site/": 12.42, "/_admin/admin/test-crud/": 371.3, "/_site/journal/$slug": 8 },
		});
		const rows = bundleComment(sizes(), head)
			.split("\n")
			.filter((line) => line.startsWith("| `"));
		expect(rows).toEqual([
			"| `/_site/work/$slug` | 20.0 kB | – | removed |",
			"| `/_site/journal/$slug` | – | 8.0 kB | new |",
			"| `/_admin/admin/test-crud/` | 367.3 kB | 371.3 kB **over** | +4.0 kB (+1.1%) |",
		]);
	});

	it("lists a font that changed", () => {
		const head = sizes({ fonts: { "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2": 40 } });
		expect(bundleComment(sizes(), head)).toContain(
			"| `@fontsource-variable/inter/files/inter-latin-wght-normal.woff2` | 47.1 kB | 40.0 kB | −7.1 kB (−15.1%) |",
		);
	});

	it("shows the head alone without a base, and ignores a sha that isn't one", () => {
		const comment = bundleComment(undefined, sizes(), { head: "not a sha" });
		expect(comment).toContain("nothing is compared");
		expect(comment).toContain("| Every page's JavaScript (budget 280 kB) | – | 271.3 kB | – |");
		expect(comment).toContain("3 routes measured.");
		expect(comment).not.toContain("not a sha");
	});
});
