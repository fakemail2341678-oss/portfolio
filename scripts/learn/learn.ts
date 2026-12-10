/**
 * Everything the documentation (/dev/docs) shows, built from the repository: its lessons (`docs/manual/`, their
 * code from the real files with its tokens and line notes) and the reference (every shared
 * export). The Vite plugin (`vite/learn-plugin.ts`) serves it to the server as `virtual:learn`;
 * nothing is committed, so it cannot go stale (decisions 0316, 0447).
 */
import { readFileSync } from "node:fs";
import { diskTree, type Tree } from "../standard/tree.ts";
import { buildCourse, COURSE_DIR, type Course, type Lesson, MANUAL_DIR } from "./course.ts";
import type { Exercise } from "./exercise.ts";
import type { QuizKey } from "./quiz.ts";
import { type Area, buildReference } from "./reference.ts";

/** The Learn course's data. */
export type Learn = { course: Course; lessons: Lesson[]; areas: Area[] };

/**
 * Sikai's data (/dev/learn, decisions 0449, 0452): the course of `docs/course/`, its lessons in
 * order, and its quizzes' keys, which only the server reads.
 */
export type SikaiCourse = { course: Course; lessons: Lesson[]; quizzes: QuizKey[] };

/** The Learn course's data from a tree (the repository on disk by default). */
export function buildLearn(tree: Tree = learnTree()): Learn {
	const { course, lessons } = buildCourse(tree, MANUAL_DIR);
	return { course, lessons, areas: buildReference(tree) };
}

/**
 * Sikai's course from a tree (the repository on disk by default), on the same engine as /dev/docs.
 * Its exercises' expected files stay out: only `pnpm learn:check` reads them (`sikaiExercises`).
 */
export function buildSikai(tree: Tree = learnTree()): SikaiCourse {
	const { course, lessons, quizzes } = buildCourse(tree, COURSE_DIR, { quizzes: true, exercises: true });
	return { course, lessons, quizzes };
}

/** Sikai's exercises (decision 0453), with each step's checks and expected files: what learn:check reads. */
export function sikaiExercises(tree: Tree = learnTree()): Exercise[] {
	return buildCourse(tree, COURSE_DIR, { quizzes: true, exercises: true }).exercises;
}

/** The folders the generator reads: the code, its tests and scripts, and the docs. */
export const LEARN_ROOTS = ["src", "tests", "scripts", "e2e", "docs"] as const;

/**
 * The files outside those folders the generator reads: the packages table, the MUST and NEVER
 * rules, the test projects with Storybook's swaps, and the browser suite's and mutation testing's
 * configs, which Sikai's lessons on the tests show, the Vite config its lessons on the packages show,
 * and the Dockerfile its lesson on starting and stopping the server shows.
 */
export const LEARN_FILES = [
	"package.json",
	"CLAUDE.md",
	"vitest.config.ts",
	".storybook/aliases.ts",
	".storybook/mocks/functions/test-crud.ts",
	".storybook/variant.ts",
	".storybook/variant-dark-ne.ts",
	"playwright.config.ts",
	"stryker.config.mjs",
	"vite.config.ts",
	"Dockerfile",
] as const;

/** The repository as the generator reads it. */
export function learnTree(root = "."): Tree {
	const tree = diskTree(root, LEARN_ROOTS);
	const own = new Set<string>(LEARN_FILES);
	return {
		files: [...tree.files, ...LEARN_FILES].sort(),
		read: (file) => (own.has(file) ? readFileSync(`${root}/${file}`, "utf8") : tree.read(file)),
	};
}
