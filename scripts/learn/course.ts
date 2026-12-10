/**
 * A course of the Learn engine (decisions 0447, 0448): `<dir>/course.md` names the modules and their
 * lessons in order, each lesson is a file of `<dir>/lessons/`, and the notes of `<dir>/notes/` sit
 * beside the code they explain. Two courses use it: the documentation (`docs/manual/`, /dev/docs)
 * and Sikai, the course (`docs/course/`, /dev/learn). Everything a lesson shows is built here from the repository: code
 * from markers, with its tokens and notes, guides' sections and tables. A lesson that names a file,
 * marker, heading or table that is not there, or a note that drifted, fails the build.
 *
 *     # Learn
 *     What the course is.
 *
 *     ## Start here            <- a module
 *     What the module covers.
 *     1. [Run it](lessons/run-it.md)
 *
 * A lesson is `# Title`, an introduction (its first paragraph is its summary), then `##` sections.
 */
import type { Tree } from "../standard/tree.ts";
import { type Exercise, exerciser } from "./exercise.ts";
import { parseFlow, parseGlossary, resolveGlossaries } from "./flow.ts";
import { highlight } from "./highlight.ts";
import { type Block, type CodeBlock, type Fenced, type Inline, parseMarkdown } from "./markdown.ts";
import { notesDir, readNotes } from "./notes.ts";
import { embedder, includer } from "./path.ts";
import { type QuizKey, quizzer } from "./quiz.ts";

/** The documentation's folder (/dev/docs). */
export const MANUAL_DIR = "docs/manual";

/** Sikai's folder, the course (/dev/learn, decision 0449). */
export const COURSE_DIR = "docs/course";

/** A course's outline: its modules and their lessons in order. */
export const courseFile = (dir: string) => `${dir}/course.md`;

/** The folder of a course's lessons, one file each, named by the lesson's slug. */
export const lessonsDir = (dir: string) => `${dir}/lessons`;

/** Slugs a lesson may not take: the pages beside the lessons (the documentation's reference, Sikai's search). */
const RESERVED = new Set(["reference", "search"]);

/** One `##` section of a lesson. */
export type Section = { id: string; title: string; blocks: Block[] };

/** One lesson: where it sits, its title, its summary (the intro's first paragraph), its text. */
export type Lesson = {
	slug: string;
	module: string;
	title: string;
	summary: string;
	intro: Block[];
	sections: Section[];
};

/** One module: its lessons' slugs in order, and what it covers. */
export type Module = { id: string; title: string; intro: Block[]; lessons: string[] };

/** The course's outline. */
export type Course = { intro: Block[]; modules: Module[] };

/** Plain text of inline runs. */
export const plain = (runs: ReadonlyArray<Inline>) => runs.map((run) => run.text).join("");

/** Code with its tokens, and its notes' code's too. */
function codeTokens(block: CodeBlock): CodeBlock {
	return {
		...block,
		lines: highlight(block.code, block.lang),
		...(block.notes && {
			notes: block.notes.map((note) => ({ ...note, blocks: note.blocks.map(withTokens) })),
		}),
	};
}

/** The block with its code's tokens: a block of code, an exercise's change, or a quiz's code. */
function withTokens(block: Block): Block {
	if (block.kind === "code") return codeTokens(block);
	if (block.kind === "change") return { ...block, lines: highlight(block.code, block.lang) };
	if (block.kind === "quiz" && block.ask === "line") return { ...block, code: codeTokens(block.code) };
	return block;
}

const noCode = (where: string) => (): Block => {
	throw new Error(`${where}: a code directive, which only a lesson may have`);
};

/** The outline: the modules (`##`) and the lessons each lists, as links to `lessons/<slug>.md`. */
function readCourse(tree: Tree, outlineFile: string): Course {
	if (!tree.files.includes(outlineFile)) throw new Error(`no ${outlineFile}`);
	const course: Course = { intro: [], modules: [] };
	for (const block of parseMarkdown(tree.read(outlineFile), noCode(outlineFile))) {
		const module = course.modules.at(-1);
		if (block.kind === "heading" && block.level === 1) continue;
		if (block.kind === "heading" && block.level === 2) {
			course.modules.push({ id: block.id, title: block.text, intro: [], lessons: [] });
		} else if (block.kind === "list" && module) {
			for (const item of block.items) {
				const link = item.find((run) => run.kind === "link");
				const slug = link?.kind === "link" ? /^lessons\/([a-z0-9-]+)\.md$/.exec(link.href)?.[1] : undefined;
				if (!slug) throw new Error(`${outlineFile}: "${plain(item)}" is not a link to lessons/<slug>.md`);
				module.lessons.push(slug);
			}
		} else if (module) module.intro.push(block);
		else course.intro.push(block);
	}
	return course;
}

/** One lesson's file, read with its directives resolved. */
function readLesson(
	dir: string,
	slug: string,
	module: string,
	tree: Tree,
	include: ReturnType<typeof includer>,
	embed: ReturnType<typeof embedder>,
	fenced: Fenced | undefined,
): Lesson {
	const file = `${lessonsDir(dir)}/${slug}.md`;
	if (!tree.files.includes(file)) throw new Error(`${courseFile(dir)}: no lesson ${file}`);
	let blocks: Block[];
	try {
		blocks = parseMarkdown(tree.read(file), include, embed, fenced);
	} catch (error) {
		throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`);
	}
	const [title, ...rest] = blocks;
	if (title?.kind !== "heading" || title.level !== 1) throw new Error(`${file}: the first line is not # Title`);
	const lesson: Lesson = { slug, module, title: title.text, summary: "", intro: [], sections: [] };
	// Anchors are unique on the page: a guide's "Names" beside the lesson's gets "names-2".
	const used = new Set<string>();
	const unique = (id: string) => {
		let candidate = id;
		for (let count = 2; used.has(candidate); count++) candidate = `${id}-${count}`;
		used.add(candidate);
		return candidate;
	};
	for (const block of rest.map(withTokens)) {
		if (block.kind === "heading" && block.level === 1) throw new Error(`${file}: a second # heading`);
		if (block.kind === "heading" && block.level === 2) {
			lesson.sections.push({ id: unique(block.id), title: block.text, blocks: [] });
			continue;
		}
		const section = lesson.sections.at(-1);
		// A subheading under the title skips a level (axe's heading-order): a guide's section or a
		// table with headings goes under a `##` of the lesson.
		if (!section && block.kind === "heading")
			throw new Error(`${file}: the heading "${block.text}" comes before the first ## section`);
		// The introduction is the lesson's summary and what it covers: a quiz asks about a section,
		// and a flow or a glossary belongs to one (the introduction draws neither).
		if (!section && block.kind === "quiz")
			throw new Error(`${file}: quiz ${block.id} comes before the first ## section`);
		if (!section && (block.kind === "flow" || block.kind === "glossary"))
			throw new Error(`${file}: a ${block.kind} comes before the first ## section`);
		const target = section?.blocks ?? lesson.intro;
		target.push(block.kind === "heading" ? { ...block, id: unique(block.id) } : block);
	}
	const first = lesson.intro.find((block) => block.kind === "paragraph");
	if (first?.kind !== "paragraph") throw new Error(`${file}: no paragraph before the first ## (its summary)`);
	lesson.summary = plain(first.text);
	return lesson;
}

/**
 * The course of `dir`, its lessons in the course's order, its quizzes' keys and its exercises.
 * Quizzes, flows and glossaries are Sikai's (`sikai: true`, decisions 0452 and 0467), and so are
 * exercises (`exercises: true`, 0453): in another course one fails the build. Throws on anything
 * missing or drifted.
 */
export function buildCourse(
	tree: Tree,
	dir: string,
	{ sikai = false, exercises = false }: { sikai?: boolean; exercises?: boolean } = {},
): { course: Course; lessons: Lesson[]; quizzes: QuizKey[]; exercises: Exercise[] } {
	const outlineFile = courseFile(dir);
	const lessonsFolder = lessonsDir(dir);
	const notesFolder = notesDir(dir);
	const course = readCourse(tree, outlineFile);
	const notes = readNotes(tree, (text, where) => parseMarkdown(text, noCode(where)), notesFolder);
	const shown = new Set<string>();
	const include = includer(tree, notes, shown);
	// A quiz's code shows without notes (they would give the answer away), and showing it doesn't
	// count as showing its region's notes.
	const includeBare = includer(tree, new Map(), new Set());
	const embed = embedder(tree);
	const keys: QuizKey[] = [];
	const steps = exercises ? exerciser() : undefined;
	const lessons: Lesson[] = [];
	const seen = new Set<string>();
	for (const module of course.modules) {
		if (module.lessons.length === 0) throw new Error(`${outlineFile}: the module ${module.title} lists no lesson`);
		for (const slug of module.lessons) {
			if (seen.has(slug)) throw new Error(`${outlineFile}: ${slug} is listed twice`);
			if (RESERVED.has(slug)) throw new Error(`${outlineFile}: ${slug} is a page of the course, not a lesson`);
			seen.add(slug);
			const quiz = sikai ? quizzer(slug, includeBare, keys) : undefined;
			const flows = new Set<string>();
			const step = steps?.lesson(slug, module.id);
			const fenced: Fenced | undefined =
				quiz || step
					? (kind, info, body) => {
							if (kind === "quiz" && quiz) return [quiz(info, body)];
							if (kind === "flow" && sikai) return [parseFlow(tree, info, body, flows)];
							if (kind === "glossary" && sikai) return [parseGlossary(info, body)];
							if (kind !== "quiz" && step) return step(kind, info, body);
							throw new Error(`a \`\`\`${kind} block, which only a lesson of Sikai may have`);
						}
					: undefined;
			lessons.push(readLesson(dir, slug, module.id, tree, include, embed, fenced));
			steps?.after(slug);
		}
	}
	const unlisted = tree.files.filter(
		(file) => file.startsWith(`${lessonsFolder}/`) && !seen.has(file.slice(lessonsFolder.length + 1, -".md".length)),
	);
	if (unlisted.length > 0) throw new Error(`${outlineFile} lists no ${unlisted.join(", ")}`);
	const titles = new Map(lessons.map((lesson) => [lesson.slug, lesson.title]));
	for (const lesson of lessons)
		for (const section of lesson.sections)
			resolveGlossaries(section.blocks, titles, `${lessonsFolder}/${lesson.slug}.md`);
	const orphans = [...notes.values()].filter((region) => !shown.has(region.target));
	if (orphans.length > 0)
		throw new Error(
			`${notesFolder}: no lesson shows ${orphans.map((region) => `${region.target} (${region.file})`).join(", ")}`,
		);
	return {
		course: { ...course, intro: course.intro.map(withTokens) },
		lessons,
		quizzes: keys.map((key) => ({ ...key, why: key.why.map(withTokens) })),
		exercises: steps?.finish(titles) ?? [],
	};
}
