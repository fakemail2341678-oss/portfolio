import { z } from "zod";

/**
 * The Learn course's data (`/dev/docs`), as `scripts/learn/` builds it from the source (decisions
 * 0316, 0447). The types mirror the generator's; `tests/server/learn.test.ts` checks the two agree.
 */

/** A run of inline text: plain, `code`, **strong** or a link. */
export type LearnInline =
	| { kind: "text"; text: string }
	| { kind: "code"; text: string }
	| { kind: "strong"; text: string }
	| { kind: "link"; text: string; href: string };

/**
 * The kinds of a code token, by index (`scripts/learn/highlight.ts`'s `TOKEN_KINDS`, which a unit
 * test holds equal): a token is `[kind, text]`.
 */
export const LEARN_TOKEN_KINDS = [
	"plain",
	"keyword",
	"string",
	"comment",
	"constant",
	"function",
	"type",
	"property",
	"punctuation",
] as const;

/** One token of a line of code: its kind (an index of LEARN_TOKEN_KINDS) and its text. */
export type LearnToken = [kind: number, text: string];

/** A line note: what lines `from` (included) to `to` (left out) of its code do, counted from 0. */
export type LearnNote = { from: number; to: number; blocks: LearnBlock[] };

/**
 * A block of code: its tokens per line (`lines`), the file and marker it was taken from (`source`)
 * with that file's line number of its first line (`start`), and its line notes.
 */
export type LearnCodeBlock = {
	kind: "code";
	lang: string;
	code: string;
	source?: string;
	start?: number;
	lines?: LearnToken[][];
	notes?: LearnNote[];
};

/**
 * A quiz of a Sikai lesson (decision 0452), without its answer (the server keeps it): a question
 * and its choices (`choice`), or a question about a block of code whose lines are the choices
 * (`line`; `pick`, the lines that may be picked, from 0). Only Sikai's course has them.
 */
export type LearnQuizBlock =
	| { kind: "quiz"; id: string; ask: "choice"; question: LearnInline[]; choices: LearnInline[][] }
	| { kind: "quiz"; id: string; ask: "line"; question: LearnInline[]; code: LearnCodeBlock; pick: number[] };

/**
 * An expected change of a Sikai exercise's step (decision 0453): one hunk of `file`, its lines in
 * `code` with each one's tokens (`lines`), whether it is kept, added or removed (`ops`), and its
 * line in the file once changed (`numbers`; null for a removed line, and in a shared list).
 */
export type LearnChangeBlock = {
	kind: "change";
	file: string;
	lang: string;
	code: string;
	ops: Array<"keep" | "add" | "remove">;
	numbers: Array<number | null>;
	lines?: LearnToken[][];
};

/**
 * A flow of a Sikai lesson (decision 0467): a request's path as steps on lanes, each step naming
 * the file that does it (`lane` is an index into `lanes`). Sikai's page draws it as a diagram.
 */
export type LearnFlowBlock = {
	kind: "flow";
	id: string;
	caption: LearnInline[];
	lanes: string[];
	steps: { lane: number; file: string; text: LearnInline[] }[];
};

/** A glossary of a Sikai lesson (decision 0467): each term, what it means, and the lesson that teaches it. */
export type LearnGlossaryBlock = {
	kind: "glossary";
	entries: { term: LearnInline[]; text: LearnInline[]; lesson: string; title: string }[];
};

/** A block of a lesson. */
export type LearnBlock =
	| { kind: "heading"; level: number; id: string; text: string }
	| { kind: "paragraph"; text: LearnInline[] }
	| { kind: "list"; ordered: boolean; items: LearnInline[][] }
	| { kind: "table"; head: LearnInline[][]; rows: LearnInline[][][] }
	| { kind: "quote"; text: LearnInline[] }
	| LearnCodeBlock
	| LearnQuizBlock
	| LearnChangeBlock
	| LearnFlowBlock
	| LearnGlossaryBlock;

/** One `##` section of a lesson, anchored at `#<id>`. */
export type LearnSection = { id: string; title: string; blocks: LearnBlock[] };

/** One lesson: its module, title, summary (the intro's first paragraph), intro and sections. */
export type LearnLesson = {
	slug: string;
	module: string;
	title: string;
	summary: string;
	intro: LearnBlock[];
	sections: LearnSection[];
};

/** One module of the course: what it covers and its lessons' slugs in order. */
export type LearnModule = { id: string; title: string; intro: LearnBlock[]; lessons: string[] };

/** The course's outline (`docs/manual/course.md`). */
export type LearnCourse = { intro: LearnBlock[]; modules: LearnModule[] };

/** A doc comment's parts: prose and code examples. */
export type LearnDocPart = { kind: "text"; text: string } | { kind: "code"; code: string };

/** What kind of thing an export is. */
export type LearnEntryKind = "component" | "hook" | "function" | "class" | "constant" | "type";

/** One export of the reference, anchored at `#<id>`. */
export type LearnEntry = {
	id: string;
	name: string;
	kind: LearnEntryKind;
	file: string;
	line: number;
	from: string;
	signature: string;
	doc: LearnDocPart[];
	guide: string;
	examples: string[];
	usedBy: number;
	use?: { file: string; line: number; code: string };
};

/** A folder of the reference with its exports. */
export type LearnArea = { id: string; folder: string; guide: string; entries: LearnEntry[] };

/** Everything the generator builds. */
export type Learn = { course: LearnCourse; lessons: LearnLesson[]; areas: LearnArea[] };

/** A lesson as a link: where it goes, its title and summary. */
export type LearnLessonLink = { slug: string; title: string; summary: string };

/** A module with its lessons as links. */
export type LearnModuleOutline = { id: string; title: string; intro: LearnBlock[]; lessons: LearnLessonLink[] };

/** The course page: its introduction and every module with its lessons. */
export type LearnCourseOutline = { intro: LearnBlock[]; modules: LearnModuleOutline[] };

/** A lesson page: the lesson, the course's outline for the rail, and the lessons before and after it. */
export type LearnLessonPage = {
	lesson: LearnLesson;
	outline: LearnModuleOutline[];
	previous: LearnLessonLink | null;
	next: LearnLessonLink | null;
};

/**
 * A route, as the devtools' "This page" shows it (decision 0317): its file, the feature folders it
 * imports, what its loader reads, what its `beforeLoad` checks, the permissions it asks for, its guide.
 */
export type LearnRoutePage = {
	id: string;
	file: string;
	features: string[];
	queries: string[];
	guards: string[];
	permissions: string[];
	guide: string;
};

/** A folder of the reference without its exports, for the reference's rail. */
export type LearnAreaSummary = { id: string; folder: string; guide: string; count: number };

/** The reference page: every folder, and the chosen folder's exports. */
export type LearnReference = { areas: LearnAreaSummary[]; area: LearnArea | null };

/**
 * A lesson's section that matched a search (`id` "" for the lesson's introduction), with the
 * lesson it is in and the text around the match.
 */
export type LearnSectionHit = { lesson: string; lessonTitle: string; id: string; title: string; snippet: string };

/** A search's results: lessons' sections and exports, at most SEARCH_LIMIT of each, and the totals. */
export type LearnSearchResult = {
	sections: LearnSectionHit[];
	entries: LearnEntry[];
	totalSections: number;
	totalEntries: number;
};

/** The most results of each kind a search shows. */
export const SEARCH_LIMIT = 50;

/** getLearnLesson's input: the lesson's slug. */
export const learnLessonInputSchema = z.strictObject({ slug: z.string().max(80) });

/** getLearnReference's input: a folder's anchor, or "" for the first folder. */
export const learnReferenceInputSchema = z.strictObject({ area: z.string().max(120) });

/** searchLearn's input: the words to look for. */
export const learnSearchInputSchema = z.strictObject({ q: z.string().trim().min(1).max(120) });
