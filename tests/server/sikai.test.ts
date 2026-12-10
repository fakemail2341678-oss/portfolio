import { describe, expect, it, vi } from "vitest";
import type { SikaiData } from "@/features/sikai/schema";
import { getCourse, getLesson, search } from "@/server/sikai/service";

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
