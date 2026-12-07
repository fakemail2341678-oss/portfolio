import { describe, expect, it, vi } from "vitest";
import type { Learn } from "@/features/learn/schema";
import { getPath, getReference, search } from "@/server/learn/service";

/**
 * The Learn page's reads (src/server/learn/service.ts) over the real data: `virtual:learn` is what
 * the generator builds from this repository. Typing the generator's answer as the feature's `Learn`
 * is the check that the two agree (decision 0316).
 */
vi.mock("virtual:learn", async () => {
	const { buildLearn } = await import("../../scripts/learn/learn");
	const learn: Learn = buildLearn();
	return { default: learn };
});

describe("the path", () => {
	it("starts at running the app and builds a feature with Test CRUD's code", async () => {
		const sections = await getPath();
		expect(sections[0]?.id).toBe("run-it");
		const build = sections.find((section) => section.id === "build-a-feature");
		const sources = build?.blocks.flatMap((block) => (block.kind === "code" && block.source ? [block.source] : []));
		expect(sources).toContain("src/functions/test-crud.ts#functions");
	});
});

describe("the reference", () => {
	it("lists every folder and the first folder's exports when none is asked for", async () => {
		const reference = await getReference("");
		expect(reference.areas.map((area) => area.folder)).toEqual(
			expect.arrayContaining(["src/lib", "src/hooks", "src/server/db", "tests/utils", "scripts/standard"]),
		);
		expect(reference.area?.id).toBe(reference.areas[0]?.id);
	});

	it("gives one folder's exports with their docs, and null for an unknown folder", async () => {
		const reference = await getReference("src-lib");
		const ensure = reference.area?.entries.find((entry) => entry.name === "ensureQuery");
		expect(ensure).toMatchObject({ from: "@/lib/query", guide: "docs/guides/routing-data.md" });
		expect(ensure?.doc.length).toBeGreaterThan(0);
		expect((await getReference("nowhere")).area).toBeNull();
	});
});

describe("search", () => {
	it("finds exports by name first, and the path's sections, with every word", async () => {
		const result = await search("ensureQuery");
		expect(result.entries[0]?.name).toBe("ensureQuery");
		expect(result.sections.map((section) => section.id)).toContain("a-request-end-to-end");
		expect(result.sections[0]?.snippet.toLowerCase()).toContain("ensurequery");
	});

	it("needs every word to match", async () => {
		const result = await search("ensureQuery zzzznotaword");
		expect(result).toEqual({ sections: [], entries: [], totalSections: 0, totalEntries: 0 });
	});
});
