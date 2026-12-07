// The index in docs/decisions/README.md, made from the "## NNNN: Title" headings of every other
// file in docs/decisions/ (one per Part of the plan, decision 0368). scripts/docs-index.ts writes it
// (`pnpm docs:index`); tests/unit/decisions-index.test.ts fails when the index is not the one the
// headings make, so no decision is left out of it.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

/** Where the decisions live, from the repository's root. */
export const DECISIONS_DIR = "docs/decisions";
/** The file that holds the index. */
export const INDEX_FILE = `${DECISIONS_DIR}/README.md`;

/** One file of decisions: its name in the folder and its text. */
export type DecisionFile = { name: string; markdown: string };

const HEADING = /^## (\d{4}): (.+)$/;
const START = "<details>";
const END = "</details>";

/**
 * GitHub's anchor for a heading's text: lower case, punctuation dropped (letters, digits,
 * spaces, hyphens and underscores stay), spaces as hyphens; a repeat gets `-1`, `-2`, ….
 */
export function anchorOf(text: string, seen: Map<string, number>): string {
	const base = text
		.toLowerCase()
		.replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
		.replace(/\s/g, "-");
	const count = seen.get(base) ?? 0;
	seen.set(base, count + 1);
	return count === 0 ? base : `${base}-${count}`;
}

/** The decision files in the folder, in name order (the index file left out). */
export function readDecisionFiles(dir = DECISIONS_DIR): DecisionFile[] {
	return readdirSync(dir)
		.filter((name) => name.endsWith(".md") && name !== "README.md")
		.sort()
		.map((name) => ({ name, markdown: readFileSync(`${dir}/${name}`, "utf8") }));
}

/** The numbered decisions of the files, in their order, each with its file and anchor. */
export function decisionEntries(files: ReadonlyArray<DecisionFile>) {
	return files.flatMap(({ name, markdown }) => {
		const seen = new Map<string, number>();
		return markdown.split("\n").flatMap((line) => {
			const anchor = line.startsWith("## ") ? anchorOf(line.slice(3), seen) : null;
			const match = HEADING.exec(line);
			return match && anchor ? [{ number: match[1], title: match[2], file: name, anchor }] : [];
		});
	});
}

/** The index block (from `<details>` to `</details>`) that the files' headings make. */
export function decisionsIndex(files: ReadonlyArray<DecisionFile>): string {
	const lines = decisionEntries(files).map(
		({ number, title, file, anchor }) => `- [${number}](${file}#${anchor}): ${title}`,
	);
	return [START, `<summary>Index (${lines.length} entries)</summary>`, "", ...lines, "", END].join("\n");
}

/** The index file with its block replaced by the one the files' headings make. */
export function withDecisionsIndex(index: string, files: ReadonlyArray<DecisionFile>): string {
	const start = index.indexOf(START);
	const end = index.indexOf(END, start);
	if (start === -1 || end === -1) throw new Error(`${INDEX_FILE} has no <details> index block`);
	return index.slice(0, start) + decisionsIndex(files) + index.slice(end + END.length);
}

/** `pnpm docs:index`: writes the index into the index file. */
export function writeDecisionsIndex(dir = DECISIONS_DIR): boolean {
	const file = `${dir}/README.md`;
	const index = readFileSync(file, "utf8");
	const next = withDecisionsIndex(index, readDecisionFiles(dir));
	if (next === index) return false;
	writeFileSync(file, next);
	return true;
}
