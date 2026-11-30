/**
 * Everything the Learn page shows, built from the repository: the path (`docs/learn.md` with its
 * code from the real files) and the reference (every shared export). The Vite plugin
 * (`vite/learn-plugin.ts`) serves it to the server as `virtual:learn`; nothing is committed, so it
 * cannot go stale (decision 0316).
 */
import { diskTree, type Tree } from "../standard/tree.ts";
import { buildPath, type Section } from "./path.ts";
import { type Area, buildReference } from "./reference.ts";

/** The Learn page's data. */
export type Learn = { sections: Section[]; areas: Area[] };

/** The Learn page's data from a tree (the repository on disk by default). */
export function buildLearn(tree: Tree = learnTree()): Learn {
	return { sections: buildPath(tree), areas: buildReference(tree) };
}

/** The folders the generator reads: the code, its tests and scripts, and the docs. */
export const LEARN_ROOTS = ["src", "tests", "scripts", "e2e", "docs"] as const;

/** The repository as the generator reads it. */
export function learnTree(root = "."): Tree {
	return diskTree(root, LEARN_ROOTS);
}
