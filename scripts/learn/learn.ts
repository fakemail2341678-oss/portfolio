/**
 * Everything the Learn course shows, built from the repository: the course (`docs/learn/`, its
 * code from the real files with its tokens and line notes) and the reference (every shared
 * export). The Vite plugin (`vite/learn-plugin.ts`) serves it to the server as `virtual:learn`;
 * nothing is committed, so it cannot go stale (decisions 0316, 0447).
 */
import { readFileSync } from "node:fs";
import { diskTree, type Tree } from "../standard/tree.ts";
import { buildCourse, type Course, type Lesson } from "./course.ts";
import { type Area, buildReference } from "./reference.ts";

/** The Learn course's data. */
export type Learn = { course: Course; lessons: Lesson[]; areas: Area[] };

/** The Learn course's data from a tree (the repository on disk by default). */
export function buildLearn(tree: Tree = learnTree()): Learn {
	return { ...buildCourse(tree), areas: buildReference(tree) };
}

/** The folders the generator reads: the code, its tests and scripts, and the docs. */
export const LEARN_ROOTS = ["src", "tests", "scripts", "e2e", "docs"] as const;

/** The files at the root the generator reads: the packages table and the MUST and NEVER rules. */
export const LEARN_FILES = ["package.json", "CLAUDE.md"] as const;

/** The repository as the generator reads it. */
export function learnTree(root = "."): Tree {
	const tree = diskTree(root, LEARN_ROOTS);
	const own = new Set<string>(LEARN_FILES);
	return {
		files: [...tree.files, ...LEARN_FILES].sort(),
		read: (file) => (own.has(file) ? readFileSync(`${root}/${file}`, "utf8") : tree.read(file)),
	};
}
