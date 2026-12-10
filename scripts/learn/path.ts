/**
 * What a lesson's directives put on the page. Its code comes from the real files: a line
 * `<!-- code: <file>#<marker> -->` takes the lines between `learn:start <marker>` and
 * `learn:end <marker>` comments in that file, so the code on the page is the code that runs, and a
 * marker that is gone fails the build (and a test). `<!-- doc: … -->` shows a guide's section,
 * `<!-- table: … -->` a table built from the repository (decision 0386).
 */

import { RULES } from "../standard/rules.ts";
import type { Tree } from "../standard/tree.ts";
import { importsTable, packageImportsTable } from "./imports.ts";
import { type Block, type Embed, type Inline, parseInline, parseMarkdown } from "./markdown.ts";
import { placeNotes, type RegionNotes } from "./notes.ts";
import { packagesTable } from "./packages.ts";
import { testsTables } from "./tests.ts";

/** A code block's language, by its file's extension. */
const LANGS: Record<string, string> = { ts: "ts", tsx: "tsx", mjs: "ts", sql: "sql", json: "json", md: "md" };

const START = (marker: string) => new RegExp(`learn:start ${marker}\\b`);
const END = (marker: string) => new RegExp(`learn:end ${marker}\\b`);

/**
 * Another region's marker inside the code shown: a blank line in its place, so every line after it
 * keeps its file's line number (dropping it shifted them by one).
 */
const blankMarkers = (lines: ReadonlyArray<string>) =>
	lines.map((line) => (/learn:(start|end) /.test(line) ? "" : line));

/** The lines between a file's `learn:start <marker>` and `learn:end <marker>`, dedented, other markers blank. */
export function excerpt(text: string, marker: string): string | undefined {
	const lines = text.replace(/\r\n/g, "\n").split("\n");
	const start = lines.findIndex((line) => START(marker).test(line));
	const end = lines.findIndex((line, index) => index > start && END(marker).test(line));
	if (start < 0 || end < 0) return undefined;
	const body = blankMarkers(lines.slice(start + 1, end));
	const indent = Math.min(...body.filter((line) => line.trim()).map((line) => /^\s*/.exec(line)?.[0].length ?? 0));
	return body.map((line) => line.slice(Number.isFinite(indent) ? indent : 0).replace(/\t/g, "  ")).join("\n");
}

/** The file's line number (from 1) of the first line of a `learn:start <marker>` region. */
export function regionStart(text: string, marker: string): number {
	return text.split("\n").findIndex((line) => START(marker).test(line)) + 2;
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
export function rootLinks(block: Block, folder: string): Block {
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
 * show as the lesson's subheadings, so the page says what the guide says, never a copy of it.
 */
export function guideSection(tree: Tree, target: string): Block[] {
	const [file = "", anchor = ""] = target.split("#");
	if (!tree.files.includes(file)) throw new Error(`doc: ${target}: no file ${file}`);
	const noCode = (): Block => {
		throw new Error(`doc: ${target}: ${file} has a code directive, which a guide may not`);
	};
	const blocks = parseMarkdown(tree.read(file), noCode);
	const start = blocks.findIndex((block) => block.kind === "heading" && block.id === anchor);
	const heading = blocks[start];
	if (heading?.kind !== "heading") throw new Error(`doc: ${target}: no heading #${anchor} in ${file}`);
	const rest = blocks.slice(start + 1);
	const end = rest.findIndex((block) => block.kind === "heading" && block.level <= heading.level);
	const folder = file.split("/").slice(0, -1).join("/");
	return (end < 0 ? rest : rest.slice(0, end)).map((block) =>
		block.kind === "heading"
			? { ...block, level: Math.max(3, block.level - heading.level + 2) }
			: rootLinks(block, folder),
	);
}

/** The tables a lesson builds from the repository: `<!-- table: <name> -->`. */
const TABLES: Record<string, (tree: Tree) => Block[]> = {
	packages: (tree) => [packagesTable(tree)],
	imports: (tree) => [importsTable(tree)],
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

/**
 * `<!-- doc: … -->` and `<!-- table: … -->`; `<!-- table: imports:<package> -->` is one package's names.
 * Throws for a file, heading or table that is not there.
 */
export const embedder =
	(tree: Tree): Embed =>
	(kind, target) => {
		if (kind === "doc") return guideSection(tree, target);
		const [name = "", argument] = target.split(/:(.+)/);
		if (name === "imports" && argument) return [packageImportsTable(tree, argument)];
		const table = argument === undefined ? TABLES[name] : undefined;
		if (!table) throw new Error(`table: no table ${target}`);
		return table(tree);
	};

/**
 * `<!-- code: <file>[#<marker>] -->` as a code block, with its line notes when a notes file has
 * some for that region (`used` collects the regions shown, so notes no lesson shows can fail).
 * Throws for a file or marker that is not there, and on a note's drift.
 */
export const includer =
	(tree: Tree, notes: ReadonlyMap<string, RegionNotes>, used: Set<string>) =>
	(target: string): Block => {
		const [file = "", marker] = target.split("#");
		if (!tree.files.includes(file)) throw new Error(`code: ${target}: no file ${file}`);
		const text = tree.read(file).replace(/\r\n/g, "\n");
		const code = marker
			? excerpt(text, marker)
			: blankMarkers(text.replace(/\n$/, "").split("\n")).join("\n").replace(/\t/g, "  ");
		if (code === undefined) throw new Error(`code: ${target}: no learn:start ${marker} in ${file}`);
		const start = marker ? regionStart(text, marker) : 1;
		const block: Block = {
			kind: "code",
			lang: LANGS[file.split(".").at(-1) ?? ""] ?? "text",
			code,
			source: target,
			start,
		};
		const region = notes.get(target);
		if (!region) return block;
		used.add(target);
		return { ...block, notes: placeNotes(region, code.split("\n"), start) };
	};
