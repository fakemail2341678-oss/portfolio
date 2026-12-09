import "@tanstack/react-start/server-only";
import type {
	Learn,
	LearnBlock,
	LearnCourseOutline,
	LearnEntry,
	LearnLesson,
	LearnLessonLink,
	LearnLessonPage,
	LearnModuleOutline,
	LearnReference,
	LearnSearchResult,
	LearnSectionHit,
} from "@/features/learn/schema";
import { SEARCH_LIMIT } from "@/features/learn/schema";

/**
 * The Learn course's reads over the data `vite/learn-plugin.ts` builds from the source (decisions
 * 0316, 0447). Loaded on first use, so a server that never serves /dev/learn never parses it.
 */
const load = async (): Promise<Learn> => (await import("virtual:learn")).default;

const linkOf = ({ slug, title, summary }: LearnLesson): LearnLessonLink => ({ slug, title, summary });

/** Every module with its lessons as links, in the course's order. */
function outlineOf({ course, lessons }: Learn): LearnModuleOutline[] {
	const bySlug = new Map(lessons.map((lesson) => [lesson.slug, lesson]));
	return course.modules.map(({ id, title, intro, lessons: slugs }) => ({
		id,
		title,
		intro,
		lessons: slugs.flatMap((slug) => {
			const lesson = bySlug.get(slug);
			return lesson ? [linkOf(lesson)] : [];
		}),
	}));
}

/** The course page: its introduction and every module with its lessons. */
export async function getCourse(): Promise<LearnCourseOutline> {
	const learn = await load();
	return { intro: learn.course.intro, modules: outlineOf(learn) };
}

/** A lesson with the course's outline and its neighbours, or null when no lesson has that slug. */
export async function getLesson(slug: string): Promise<LearnLessonPage | null> {
	const learn = await load();
	const index = learn.lessons.findIndex((lesson) => lesson.slug === slug);
	const lesson = learn.lessons[index];
	if (!lesson) return null;
	// Only titles in the rail: the summaries are the course page's.
	const outline = outlineOf(learn).map((module) => ({
		...module,
		intro: [],
		lessons: module.lessons.map((link) => ({ ...link, summary: "" })),
	}));
	const neighbour = (at: number) => {
		const other = learn.lessons[at];
		return other ? linkOf(other) : null;
	};
	return { lesson, outline, previous: neighbour(index - 1), next: neighbour(index + 1) };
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

/** The text of blocks, for search: prose, tables, lists, code and its notes. */
function blocksText(blocks: ReadonlyArray<LearnBlock>): string {
	const runs = (inline: ReadonlyArray<{ text: string }>) => inline.map((run) => run.text).join("");
	return blocks
		.map((block): string => {
			switch (block.kind) {
				case "heading":
					return block.text;
				case "paragraph":
				case "quote":
					return runs(block.text);
				case "list":
					return block.items.map(runs).join(" ");
				case "table":
					return [block.head, ...block.rows].map((row) => row.map(runs).join(" ")).join(" ");
				default:
					return [block.code, ...(block.notes ?? []).map((note) => blocksText(note.blocks))].join(" ");
			}
		})
		.join(" ")
		.replace(/\s+/g, " ");
}

const SNIPPET_RADIUS = 80;

/** The text around the first word of the query found in `text`. */
function snippetOf(text: string, words: ReadonlyArray<string>): string {
	const lower = text.toLowerCase();
	const at = Math.max(0, Math.min(...words.map((word) => lower.indexOf(word)).filter((index) => index >= 0)));
	const start = Math.max(0, at - SNIPPET_RADIUS);
	const end = Math.min(text.length, at + SNIPPET_RADIUS);
	return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

/**
 * The lessons' sections (and introductions) and the exports that hold every word of `q` (case
 * ignored). Exports whose name matches come first, then by name; sections keep the course's order.
 */
export async function search(q: string): Promise<LearnSearchResult> {
	const { lessons, areas } = await load();
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);
	const holdsAll = (text: string) => {
		const lower = text.toLowerCase();
		return words.every((word) => lower.includes(word));
	};
	const sectionHits: LearnSectionHit[] = [];
	for (const lesson of lessons) {
		const parts = [
			{ id: "", title: lesson.title, blocks: lesson.intro },
			...lesson.sections.map(({ id, title, blocks }) => ({ id, title, blocks })),
		];
		for (const part of parts) {
			const text = `${part.title} ${blocksText(part.blocks)}`;
			if (holdsAll(text))
				sectionHits.push({
					lesson: lesson.slug,
					lessonTitle: lesson.title,
					id: part.id,
					title: part.title,
					snippet: snippetOf(text, words),
				});
		}
	}
	const entryText = (entry: LearnEntry) =>
		[
			entry.name,
			entry.file,
			entry.signature,
			...entry.doc.map((part) => (part.kind === "text" ? part.text : part.code)),
		].join(" ");
	const nameScore = (entry: LearnEntry) => (holdsAll(entry.name) ? 0 : 1);
	const entries = areas
		.flatMap((area) => area.entries)
		.filter((entry) => holdsAll(entryText(entry)))
		.sort((a, b) => nameScore(a) - nameScore(b) || a.name.localeCompare(b.name));
	return {
		sections: sectionHits.slice(0, SEARCH_LIMIT),
		entries: entries.slice(0, SEARCH_LIMIT),
		totalSections: sectionHits.length,
		totalEntries: entries.length,
	};
}
