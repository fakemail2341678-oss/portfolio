import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { featureNames, renderTemplates } from "../../../scripts/lib/feature-templates";
import { unmatchedLines } from "../../utils/line-match";
import known from "./generator-test-crud.json";

/**
 * `pnpm new:feature test-crud --public` and Test CRUD are the same code, line for line
 * where they can be (PLAN Task 110a, decision 0319): every line the templates make is in
 * Test CRUD's file, in the same order, except the lines `generator-test-crud.json` lists
 * with the reason. Test CRUD's own lines (images, tags, the status, the rail, the quick
 * view, the masked links) are its extras. A line that drifts on either side fails here;
 * a listed line that matches again must leave the list.
 */
const files = renderTemplates("scripts/templates/feature", featureNames("test-crud", "Test CRUD"), {
	public: true,
	localized: false,
});

/** Test CRUD's public pages are /dev's reference pages, not the generated feature's /<name>. */
const testCrudPath = (target: string) => target.replace("src/routes/_public/test-crud/", "src/routes/dev/test-crud/");

/** Rendered files with no counterpart to compare line by line, and why. */
const NOT_COMPARED: Record<string, string> = {
	"src/features/test-crud/components/test-crud-public-page.tsx":
		"Test CRUD's public pages are /dev's reference pages: a card grid, the quick view and the masked link, in their own components",
	"src/routes/_public/test-crud/index.tsx": "the same: /dev/test-crud's list is a card grid with the quick view",
	"src/routes/_public/test-crud/$slug.tsx": "the same: /dev/test-crud/$slug shows images, the body and the price",
	"tests/server/test-crud-service.test.ts":
		"test data: Test CRUD's test runs images through the fake Cloudinary, the template's tests its own fields",
	".storybook/mocks/functions/test-crud.ts": "test data: Test CRUD's stand-ins read the shared sample data",
	".storybook/mocks/functions/test-crud-public.ts": "test data: the same",
};

const KNOWN: Record<string, { why: string; lines: string[] }> = known;

describe("the generator's output and Test CRUD, line for line", () => {
	it("renders every file Test CRUD has a counterpart for", () => {
		const missing = files
			.map((file) => file.target)
			.filter((target) => !(target in NOT_COMPARED) && !existsSync(testCrudPath(target)));
		expect(missing).toEqual([]);
		expect(Object.keys(NOT_COMPARED).filter((target) => !files.some((file) => file.target === target))).toEqual([]);
	});

	it.each(files.filter((file) => !(file.target in NOT_COMPARED)))("$target", ({ target, content }) => {
		const left = unmatchedLines(content, readFileSync(testCrudPath(target), "utf8"));
		expect(left).toEqual(KNOWN[target]?.lines ?? []);
	});

	it("lists only rendered files, each with its reason", () => {
		const targets = new Set(files.map((file) => file.target));
		expect(Object.keys(KNOWN).filter((target) => !targets.has(target) || target in NOT_COMPARED)).toEqual([]);
		expect(Object.values(KNOWN).filter((entry) => entry.why.trim() === "" || entry.lines.length === 0)).toEqual([]);
	});
});
