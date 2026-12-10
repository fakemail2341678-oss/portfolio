import "@tanstack/react-start/server-only";
import type { LearnCourseOutline, LearnLessonPage } from "@/features/learn/schema";
import { SEARCH_LIMIT } from "@/features/learn/schema";
import { callNumbers } from "@/features/sikai/lib/call-number";
import type { SikaiData, SikaiSearchResult } from "@/features/sikai/schema";
import { courseOutline, lessonPage, queryWords, searchSections } from "@/server/learn/course";

/**
 * Sikai's reads (/dev/learn, decision 0449) over the course `vite/learn-plugin.ts` builds from
 * `docs/course/`, with the reads the documentation shares (`src/server/learn/course.ts`). Loaded on
 * first use, so a server that never serves /dev/learn never parses it. Dev-only, like the pages.
 */
const load = async (): Promise<SikaiData> => (await import("virtual:sikai")).default;

/** The course page: its introduction and every module with its lessons. */
export async function getCourse(): Promise<LearnCourseOutline> {
	return courseOutline(await load());
}

/** A lesson with the course's outline and its neighbours, or null when no lesson has that slug. */
export async function getLesson(slug: string): Promise<LearnLessonPage | null> {
	return lessonPage(await load(), slug);
}

/** The lessons' introductions and sections that hold every word of `q`, in the course's order. */
export async function search(q: string): Promise<SikaiSearchResult> {
	const data = await load();
	const numbers = callNumbers(courseOutline(data).modules);
	const hits = searchSections(data.lessons, queryWords(q));
	return {
		hits: hits.slice(0, SEARCH_LIMIT).map((hit) => ({ ...hit, number: numbers.get(hit.lesson) ?? "" })),
		total: hits.length,
	};
}
