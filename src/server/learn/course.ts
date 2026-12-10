import "@tanstack/react-start/server-only";
import type {
	LearnBlock,
	LearnCourse,
	LearnCourseOutline,
	LearnLesson,
	LearnLessonLink,
	LearnLessonPage,
	LearnModuleOutline,
	LearnSectionHit,
} from "@/features/learn/schema";

/**
 * The reads every course of the engine shares (decisions 0447, 0449): the documentation at
 * /dev/docs (`./service.ts`) and Sikai at /dev/learn (`src/server/sikai/service.ts`) call them over
 * their own data.
 */

/** A course's data: its outline and its lessons in order. */
export type CourseData = { course: LearnCourse; lessons: ReadonlyArray<LearnLesson> };

const linkOf = ({ slug, title, summary }: LearnLesson): LearnLessonLink => ({ slug, title, summary });

/** Every module with its lessons as links, in the course's order. */
function outlineOf({ course, lessons }: CourseData): LearnModuleOutline[] {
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
export function courseOutline(data: CourseData): LearnCourseOutline {
	return { intro: data.course.intro, modules: outlineOf(data) };
}

/** A lesson with the course's outline and its neighbours, or null when no lesson has that slug. */
export function lessonPage(data: CourseData, slug: string): LearnLessonPage | null {
	const index = data.lessons.findIndex((lesson) => lesson.slug === slug);
	const lesson = data.lessons[index];
	if (!lesson) return null;
	// Only titles in the rail: the summaries are the course page's.
	const outline = outlineOf(data).map((module) => ({
		...module,
		intro: [],
		lessons: module.lessons.map((link) => ({ ...link, summary: "" })),
	}));
	const neighbour = (at: number) => {
		const other = data.lessons[at];
		return other ? linkOf(other) : null;
	};
	return { lesson, outline, previous: neighbour(index - 1), next: neighbour(index + 1) };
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
				// A quiz's question and choices; its answer and why are not in the lesson (decision 0452).
				case "quiz":
					return [block.question, ...(block.ask === "choice" ? block.choices : [])].map(runs).join(" ");
				// An exercise's expected change: its file and its lines (decision 0453).
				case "change":
					return `${block.file} ${block.code}`;
				// A flow's caption, lanes and steps, with each step's file (decision 0467).
				case "flow":
					return [
						runs(block.caption),
						...block.lanes,
						...block.steps.map((step) => `${step.file} ${runs(step.text)}`),
					].join(" ");
				// A glossary's terms and what each means.
				case "glossary":
					return block.entries.map((entry) => `${runs(entry.term)} ${runs(entry.text)}`).join(" ");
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

/** The words of a query, lowercased: a text matches when it holds every one of them. */
export const queryWords = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

/** Whether `text` holds every word (case ignored). */
export function holdsAll(text: string, words: ReadonlyArray<string>): boolean {
	const lower = text.toLowerCase();
	return words.every((word) => lower.includes(word));
}

/**
 * Every lesson's introduction and section that holds every word, in the course's order, with the
 * text around the first match. Notes and code count: a search finds what a lesson's code shows.
 */
export function searchSections(lessons: ReadonlyArray<LearnLesson>, words: ReadonlyArray<string>): LearnSectionHit[] {
	const hits: LearnSectionHit[] = [];
	for (const lesson of lessons) {
		const parts = [
			{ id: "", title: lesson.title, blocks: lesson.intro },
			...lesson.sections.map(({ id, title, blocks }) => ({ id, title, blocks })),
		];
		for (const part of parts) {
			const text = `${part.title} ${blocksText(part.blocks)}`;
			if (holdsAll(text, words))
				hits.push({
					lesson: lesson.slug,
					lessonTitle: lesson.title,
					id: part.id,
					title: part.title,
					snippet: snippetOf(text, words),
				});
		}
	}
	return hits;
}
