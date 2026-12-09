import { describe, expect, it, vi } from "vitest";
import type { Learn } from "@/features/learn/schema";
import { getCourse, getLesson, getReference, search } from "@/server/learn/service";

/**
 * The Learn course's reads (src/server/learn/service.ts) over the real data: `virtual:learn` is what
 * the generator builds from this repository. Typing the generator's answer as the feature's `Learn`
 * is the check that the two agree (decisions 0316, 0447).
 */
vi.mock("virtual:learn", async () => {
	const { buildLearn } = await import("../../scripts/learn/learn");
	const learn: Learn = buildLearn();
	return { default: learn };
});

describe("the course", () => {
	it("starts at running the app, each module with its lessons and their summaries", async () => {
		const course = await getCourse();
		expect(course.modules[0]?.lessons[0]).toMatchObject({ slug: "run-it", title: "Run it" });
		for (const module of course.modules) for (const lesson of module.lessons) expect(lesson.summary).not.toBe("");
	});
});

describe("a lesson", () => {
	it("builds a feature with Test CRUD's code, between its neighbours, with the course's titles beside it", async () => {
		const page = await getLesson("build-a-feature");
		const sources = page?.lesson.sections.flatMap((section) =>
			section.blocks.flatMap((block) => (block.kind === "code" && block.source ? [block.source] : [])),
		);
		expect(sources).toContain("src/functions/test-crud.ts#functions");
		expect(page?.previous?.slug).toBe("request-end-to-end");
		expect(page?.next?.slug).toBe("the-kit");
		expect(page?.outline.flatMap((module) => module.lessons.map((lesson) => lesson.summary))).not.toContain(
			expect.stringMatching(/./),
		);
	});

	it("has no neighbour before the first lesson, and is null for a slug that is no lesson", async () => {
		expect((await getLesson("run-it"))?.previous).toBeNull();
		expect(await getLesson("no-such-lesson")).toBeNull();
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
	it("finds exports by name first, and the lessons' sections, with every word", async () => {
		const result = await search("ensureQuery");
		expect(result.entries[0]?.name).toBe("ensureQuery");
		expect(result.sections).toContainEqual(expect.objectContaining({ lesson: "request-end-to-end", id: "" }));
		expect(result.sections[0]?.snippet.toLowerCase()).toContain("ensurequery");
	});

	it("needs every word to match", async () => {
		const result = await search("ensureQuery zzzznotaword");
		expect(result).toEqual({ sections: [], entries: [], totalSections: 0, totalEntries: 0 });
	});
});
