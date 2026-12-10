import { describe, expect, it, vi } from "vitest";
import type { SikaiData } from "@/features/sikai/schema";
import { getCourse, getLesson, search } from "@/server/sikai/service";
import { sikaiExercises } from "../../scripts/learn/learn";

/**
 * Sikai's reads (src/server/sikai/service.ts) over the real course: `virtual:sikai` is what the
 * engine builds from docs/course/. Typing the engine's answer as the feature's `SikaiData` is the
 * check that the two agree (decision 0449).
 */
vi.mock("virtual:sikai", async () => {
	const { buildSikai } = await import("../../scripts/learn/learn");
	const sikai: SikaiData = buildSikai();
	return { default: sikai };
});

describe("the course", () => {
	it("starts at how the course works, each lesson with its summary", async () => {
		const course = await getCourse();
		expect(course.modules[0]?.lessons[0]).toMatchObject({ slug: "how-this-course-works" });
		for (const module of course.modules) for (const lesson of module.lessons) expect(lesson.summary).not.toBe("");
	});
});

describe("a lesson", () => {
	it("shows the layout's guard, its code from the route with a note on every line", async () => {
		const page = await getLesson("how-this-course-works");
		const code = page?.lesson.sections.flatMap((section) =>
			section.blocks.flatMap((block) => (block.kind === "code" ? [block] : [])),
		);
		expect(code?.map((block) => block.source)).toContain("src/routes/_sikai/route.tsx#guard");
		expect(code?.find((block) => block.source?.endsWith("#guard"))?.notes?.length).toBeGreaterThan(0);
		expect(page?.previous).toBeNull();
	});

	it("shows a request end to end and Test CRUD line by line, every block of code with its notes", async () => {
		const course = await getCourse();
		// An exercise's lessons show commands and the SQL to expect, written in the lesson (decision 0453).
		const steps = new Set(sikaiExercises().flatMap((exercise) => exercise.steps.map((step) => step.lesson)));
		const lessons = course.modules
			.slice(1)
			.flatMap((module) => module.lessons.map((lesson) => lesson.slug))
			.filter((slug) => !steps.has(slug));
		expect(steps.size).toBeGreaterThan(0);
		expect(lessons).toContain("a-page-end-to-end");
		expect(lessons).toContain("the-repository");
		const shown = new Set<string>();
		for (const slug of lessons) {
			const page = await getLesson(slug);
			for (const section of page?.lesson.sections ?? []) {
				for (const block of section.blocks) {
					if (block.kind !== "code") continue;
					expect(block.notes?.length, `${slug}: ${block.source}`).toBeGreaterThan(0);
					shown.add(block.source ?? "");
				}
			}
		}
		// Test CRUD's core files, each shown whole.
		for (const file of [
			"src/server/db/schema/test-crud.ts",
			"src/features/test-crud/schema.ts",
			"src/server/test-crud/repository.ts",
			"src/server/test-crud/service.ts",
			"src/functions/test-crud.ts",
			"src/features/test-crud/queries.ts",
			"src/features/test-crud/search.ts",
			"src/features/test-crud/components/test-crud-list.tsx",
			"src/features/test-crud/components/test-crud-form.tsx",
		])
			expect(shown).toContain(file);
	});

	it("is null for a slug that is no lesson", async () => {
		expect(await getLesson("no-such-lesson")).toBeNull();
	});
});

describe("search", () => {
	it("finds the sections holding every word, each with its lesson's call number", async () => {
		const result = await search("guard production");
		expect(result.total).toBeGreaterThan(0);
		expect(result.hits[0]).toMatchObject({ lesson: "how-this-course-works", number: "1.1" });
		expect(result.hits.every((hit) => /^\d+\.\d+$/.test(hit.number))).toBe(true);
	});

	it("finds nothing for a word no lesson holds", async () => {
		expect(await search("zyzzyva-quux")).toEqual({ hits: [], total: 0 });
	});
});
