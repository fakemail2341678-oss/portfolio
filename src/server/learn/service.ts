import "@tanstack/react-start/server-only";
import type {
	Learn,
	LearnCourseOutline,
	LearnEntry,
	LearnLessonPage,
	LearnReference,
	LearnSearchResult,
} from "@/features/learn/schema";
import { SEARCH_LIMIT } from "@/features/learn/schema";
import { courseOutline, holdsAll, lessonPage, queryWords, searchSections } from "./course";

/**
 * The Learn course's reads over the data `vite/learn-plugin.ts` builds from the source (decisions
 * 0316, 0447). Loaded on first use, so a server that never serves /dev/docs never parses it. The
 * course's own reads are `./course.ts`, which Sikai shares (decision 0449).
 */
const load = async (): Promise<Learn> => (await import("virtual:learn")).default;

/** The course page: its introduction and every module with its lessons. */
export async function getCourse(): Promise<LearnCourseOutline> {
	return courseOutline(await load());
}

/** A lesson with the course's outline and its neighbours, or null when no lesson has that slug. */
export async function getLesson(slug: string): Promise<LearnLessonPage | null> {
	return lessonPage(await load(), slug);
}

/** Every folder of the reference (with its count), and the exports of `area` (the first folder when ""). */
export async function getReference(area: string): Promise<LearnReference> {
	const { areas } = await load();
	const chosen = area ? areas.find((item) => item.id === area) : areas[0];
	return {
		areas: areas.map(({ id, folder, guide, entries }) => ({ id, folder, guide, count: entries.length })),
		area: chosen ?? null,
	};
}

/**
 * The lessons' sections (and introductions) and the exports that hold every word of `q` (case
 * ignored). Exports whose name matches come first, then by name; sections keep the course's order.
 */
export async function search(q: string): Promise<LearnSearchResult> {
	const { lessons, areas } = await load();
	const words = queryWords(q);
	const sectionHits = searchSections(lessons, words);
	const entryText = (entry: LearnEntry) =>
		[
			entry.name,
			entry.file,
			entry.signature,
			...entry.doc.map((part) => (part.kind === "text" ? part.text : part.code)),
		].join(" ");
	const nameScore = (entry: LearnEntry) => (holdsAll(entry.name, words) ? 0 : 1);
	const entries = areas
		.flatMap((area) => area.entries)
		.filter((entry) => holdsAll(entryText(entry), words))
		.sort((a, b) => nameScore(a) - nameScore(b) || a.name.localeCompare(b.name));
	return {
		sections: sectionHits.slice(0, SEARCH_LIMIT),
		entries: entries.slice(0, SEARCH_LIMIT),
		totalSections: sectionHits.length,
		totalEntries: entries.length,
	};
}
