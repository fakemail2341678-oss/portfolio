import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
	anchorOf,
	decisionEntries,
	decisionsIndex,
	INDEX_FILE,
	readDecisionFiles,
	withDecisionsIndex,
} from "../../scripts/lib/decisions-index";

/**
 * The index in docs/decisions/README.md (Part 9 Task 127a; one file per Part since decision 0368):
 * made from the headings by `pnpm docs:index`, so a decision added without it fails here. It had
 * fallen 53 entries behind.
 */
describe("the decisions index", () => {
	it("is the one the files' headings make", () => {
		const index = readFileSync(INDEX_FILE, "utf8");
		expect(withDecisionsIndex(index, readDecisionFiles()), "run pnpm docs:index").toBe(index);
	});

	it("numbers each decision once, rising from file to file", () => {
		const numbers = decisionEntries(readDecisionFiles()).map(({ number }) => Number(number));
		expect(numbers.length).toBeGreaterThan(0);
		expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
		expect(new Set(numbers).size).toBe(numbers.length);
	});

	it("links each heading by GitHub's anchor: punctuation dropped, spaces as hyphens, repeats numbered", () => {
		const seen = new Map<string, number>();
		expect(anchorOf("0006: Import alias is `@/`, not the starter's `#/`", seen)).toBe(
			"0006-import-alias-is--not-the-starters-",
		);
		expect(anchorOf("0071: A required `VITE_SITE_URL`", seen)).toBe("0071-a-required-vite_site_url");
		expect(anchorOf("Notes", seen)).toBe("notes");
		expect(anchorOf("Notes", seen)).toBe("notes-1");
	});

	it("lists only the numbered decisions, in the files' order, each linked into its file", () => {
		const index = decisionsIndex([
			{ name: "01-a.md", markdown: ["## 0002: Two", "## Other", "## 0001: One"].join("\n") },
			{ name: "02-b.md", markdown: "## 0003: Three" },
		]);
		expect(index).toContain("<summary>Index (3 entries)</summary>");
		expect(index.indexOf("[0002](01-a.md#0002-two): Two")).toBeLessThan(index.indexOf("[0001](01-a.md#0001-one): One"));
		expect(index).toContain("[0003](02-b.md#0003-three): Three");
		expect(index).not.toContain("Other");
	});
});
