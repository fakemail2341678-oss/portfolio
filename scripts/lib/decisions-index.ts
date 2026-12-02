// The index at the top of docs/decisions.md, made from its "## NNNN: Title" headings (Part 9
// Task 127a). scripts/docs-index.ts writes it (`pnpm docs:index`); tests/unit/decisions-index.test.ts
// fails when the file's index is not the one its headings make, so no decision is left out of it.
import { readFileSync, writeFileSync } from "node:fs";

/** Where the decisions live, from the repository's root. */
export const DECISIONS_FILE = "docs/decisions.md";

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

/** The index block (from `<details>` to `</details>`) that the file's headings make. */
export function decisionsIndex(markdown: string): string {
	const seen = new Map<string, number>();
	const lines: string[] = [];
	for (const line of markdown.split("\n")) {
		const heading = line.startsWith("## ") ? anchorOf(line.slice(3), seen) : null;
		const match = HEADING.exec(line);
		if (match && heading) lines.push(`- [${match[1]}](#${heading}): ${match[2]}`);
	}
	return [START, `<summary>Index (${lines.length} entries)</summary>`, "", ...lines, "", END].join("\n");
}

/** The file with its index block replaced by the one its headings make. */
export function withDecisionsIndex(markdown: string): string {
	const start = markdown.indexOf(START);
	const end = markdown.indexOf(END, start);
	if (start === -1 || end === -1) throw new Error(`${DECISIONS_FILE} has no <details> index block`);
	return markdown.slice(0, start) + decisionsIndex(markdown) + markdown.slice(end + END.length);
}

/** `pnpm docs:index`: writes the index into the file. */
export function writeDecisionsIndex(file = DECISIONS_FILE): boolean {
	const markdown = readFileSync(file, "utf8");
	const next = withDecisionsIndex(markdown);
	if (next === markdown) return false;
	writeFileSync(file, next);
	return true;
}
