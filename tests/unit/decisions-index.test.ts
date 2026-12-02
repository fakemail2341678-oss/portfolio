import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anchorOf, DECISIONS_FILE, decisionsIndex, withDecisionsIndex } from "../../scripts/lib/decisions-index";

/**
 * The index at the top of docs/decisions.md (Part 9 Task 127a): made from the headings by
 * `pnpm docs:index`, so a decision added without it fails here. It had fallen 53 entries behind.
 */
describe("the decisions index", () => {
	it("is the one the file's headings make", () => {
		const markdown = readFileSync(DECISIONS_FILE, "utf8");
		expect(withDecisionsIndex(markdown), "run pnpm docs:index").toBe(markdown);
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

	it("lists only the numbered decisions, in the file's order, and counts them", () => {
		const index = decisionsIndex(["## 0002: Two", "## Other", "## 0001: One"].join("\n"));
		expect(index).toContain("<summary>Index (2 entries)</summary>");
		expect(index.indexOf("[0002](#0002-two): Two")).toBeLessThan(index.indexOf("[0001](#0001-one): One"));
		expect(index).not.toContain("Other");
	});
});
