/**
 * The Learn page's path: `docs/learn.md` read into sections, one per `##` heading. Its code comes
 * from the real files: a line `<!-- code: <file>#<marker> -->` takes the lines between
 * `learn:start <marker>` and `learn:end <marker>` comments in that file, so the code on the page
 * is the code that runs, and a marker that is gone fails the build (and a test).
 */
import type { Tree } from "../standard/tree.ts";
import { type Block, parseMarkdown } from "./markdown.ts";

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

/** The path's sections. Throws when an include names a file or marker that does not exist. */
export function buildPath(tree: Tree): Section[] {
	const include = (target: string): Block => {
		const [file = "", marker] = target.split("#");
		if (!tree.files.includes(file)) throw new Error(`${PATH_FILE}: no file ${file}`);
		const code = marker ? excerpt(tree.read(file), marker) : tree.read(file);
		if (code === undefined) throw new Error(`${PATH_FILE}: no learn:start ${marker} in ${file}`);
		return { kind: "code", lang: LANGS[file.split(".").at(-1) ?? ""] ?? "text", code, source: target };
	};
	const sections: Section[] = [];
	for (const block of parseMarkdown(tree.read(PATH_FILE), include)) {
		if (block.kind === "heading" && block.level === 1) continue;
		if (block.kind === "heading" && block.level === 2) {
			sections.push({ id: block.id, title: block.text, blocks: [] });
			continue;
		}
		sections.at(-1)?.blocks.push(block);
	}
	return sections;
}
