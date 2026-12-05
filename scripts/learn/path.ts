/**
 * The Learn page's path: `docs/learn.md` read into sections, one per `##` heading. Its code comes
 * from the real files: a line `<!-- code: <file>#<marker> -->` takes the lines between
 * `learn:start <marker>` and `learn:end <marker>` comments in that file, so the code on the page
 * is the code that runs, and a marker that is gone fails the build (and a test).
 */

import { RULES } from "../standard/rules.ts";
import type { Tree } from "../standard/tree.ts";
import { type Block, type Embed, type Inline, parseInline, parseMarkdown } from "./markdown.ts";
import { packagesTable } from "./packages.ts";
import { testsTables } from "./tests.ts";

/** The file the path is written in. */
export const PATH_FILE = "docs/learn.md";

/** One step of the path. */
export type Section = { id: string; title: string; blocks: Block[] };

const LANGS: Record<string, string> = { ts: "ts", tsx: "tsx", sql: "sql", json: "json", md: "md" };

/** The lines between a file's `learn:start <marker>` and `learn:end <marker>`, dedented, markers out. */
export function excerpt(text: string, marker: string): string | undefined {
	const lines = text.replace(/\r\n/g, "\n").split("\n");
	const start = lines.findIndex((line) => new RegExp(`learn:start ${marker}\\b`).test(line));
	const end = lines.findIndex((line, index) => index > start && new RegExp(`learn:end ${marker}\\b`).test(line));
	if (start < 0 || end < 0) return undefined;
	const body = lines.slice(start + 1, end).filter((line) => !/learn:(start|end) /.test(line));
	const indent = Math.min(...body.filter((line) => line.trim()).map((line) => /^\s*/.exec(line)?.[0].length ?? 0));
	return body.map((line) => line.slice(Number.isFinite(indent) ? indent : 0).replace(/\t/g, "  ")).join("\n");
}

/** A link of a guide, relative to the guide (`crud.md`), as a path from the repository's root. */
function rootLink(run: Inline, folder: string): Inline {
	if (run.kind !== "link" || /^(https?:|#|\/)/.test(run.href)) return run;
	const parts = folder ? folder.split("/") : [];
	for (const part of run.href.split("/")) {
		if (part === "..") parts.pop();
		else if (part !== ".") parts.push(part);
	}
	return { ...run, href: parts.join("/") };
}

/** A block of a guide with its links made relative to the root. */
function rootLinks(block: Block, folder: string): Block {
	const runs = (inline: Inline[]) => inline.map((run) => rootLink(run, folder));
	switch (block.kind) {
		case "paragraph":
		case "quote":
			return { ...block, text: runs(block.text) };
		case "list":
			return { ...block, items: block.items.map(runs) };
		case "table":
			return { ...block, head: block.head.map(runs), rows: block.rows.map((row) => row.map(runs)) };
		default:
			return block;
	}
}

/**
 * A guide's section, from its heading (by anchor) to the next heading of its level or above, the
 * heading itself left out: `<!-- doc: docs/guides/conventions.md#the-standard -->`. Its subheadings
 * show as the path's subheadings, so the page says what the guide says, never a copy of it.
 */
export function guideSection(tree: Tree, target: string): Block[] {
	const [file = "", anchor = ""] = target.split("#");
	if (!tree.files.includes(file)) throw new Error(`${PATH_FILE}: no file ${file}`);
	const noCode = (): Block => {
		throw new Error(`${PATH_FILE}: ${file} has a code directive, which a guide may not`);
	};
	const blocks = parseMarkdown(tree.read(file), noCode);
	const start = blocks.findIndex((block) => block.kind === "heading" && block.id === anchor);
	const heading = blocks[start];
	if (heading?.kind !== "heading") throw new Error(`${PATH_FILE}: no heading #${anchor} in ${file}`);
	const rest = blocks.slice(start + 1);
	const end = rest.findIndex((block) => block.kind === "heading" && block.level <= heading.level);
	const folder = file.split("/").slice(0, -1).join("/");
	return (end < 0 ? rest : rest.slice(0, end)).map((block) =>
		block.kind === "heading"
			? { ...block, level: Math.max(3, block.level - heading.level + 2) }
			: rootLinks(block, folder),
	);
}

/** The tables the path builds from the repository: `<!-- table: <name> -->`. */
const TABLES: Record<string, (tree: Tree) => Block[]> = {
	packages: (tree) => [packagesTable(tree)],
	tests: testsTables,
	standard: () => [
		{
			kind: "table",
			head: [parseInline("Rule"), parseInline("What it says"), parseInline("Its deviations")],
			rows: RULES.map((rule) => [
				[{ kind: "code", text: rule.id }],
				parseInline(rule.rule),
				[{ kind: "code", text: `pnpm standard --list ${rule.id}` }],
			]),
		},
	],
};

/** The path's sections. Throws when an include names a file, marker, heading or table that does not exist. */
export function buildPath(tree: Tree): Section[] {
	const include = (target: string): Block => {
		const [file = "", marker] = target.split("#");
		if (!tree.files.includes(file)) throw new Error(`${PATH_FILE}: no file ${file}`);
		const code = marker ? excerpt(tree.read(file), marker) : tree.read(file);
		if (code === undefined) throw new Error(`${PATH_FILE}: no learn:start ${marker} in ${file}`);
		return { kind: "code", lang: LANGS[file.split(".").at(-1) ?? ""] ?? "text", code, source: target };
	};
	const embed: Embed = (kind, target) => {
		if (kind === "doc") return guideSection(tree, target);
		const table = TABLES[target];
		if (!table) throw new Error(`${PATH_FILE}: no table ${target}`);
		return table(tree);
	};
	const sections: Section[] = [];
	// Anchors are unique on the page: a guide's "Names" beside the path's gets "names-2".
	const used = new Set<string>();
	const unique = (id: string) => {
		let candidate = id;
		for (let count = 2; used.has(candidate); count++) candidate = `${id}-${count}`;
		used.add(candidate);
		return candidate;
	};
	for (const block of parseMarkdown(tree.read(PATH_FILE), include, embed)) {
		if (block.kind === "heading" && block.level === 1) continue;
		if (block.kind === "heading" && block.level === 2) {
			sections.push({ id: unique(block.id), title: block.text, blocks: [] });
			continue;
		}
		sections.at(-1)?.blocks.push(block.kind === "heading" ? { ...block, id: unique(block.id) } : block);
	}
	return sections;
}
