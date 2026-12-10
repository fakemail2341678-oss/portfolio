/**
 * The Markdown the Learn course is written in (`docs/manual/`), read into blocks the page renders
 * with React. Only what the course uses: headings, paragraphs, lists, tables, quotes, fenced
 * code, and inline code, bold and links. No HTML passes through: every block is text.
 */
import type { FlowBlock, GlossaryBlock } from "./flow.ts";

/** A run of inline text: plain, `code`, **strong** or a [link](href). */
export type Inline =
	| { kind: "text"; text: string }
	| { kind: "code"; text: string }
	| { kind: "strong"; text: string }
	| { kind: "link"; text: string; href: string };

/**
 * A block of code. Once the course is built it carries `lines`, its tokens per line (`[kind, text]`,
 * `scripts/learn/highlight.ts`); `source`, the file and marker it was taken from; `start`, that
 * file's line number of its first line; `notes`, its line notes (`scripts/learn/notes.ts`).
 */
export type CodeBlock = {
	kind: "code";
	lang: string;
	code: string;
	source?: string;
	start?: number;
	lines?: [kind: number, text: string][][];
	notes?: { from: number; to: number; blocks: Block[] }[];
};

/**
 * A quiz of a Sikai lesson (`scripts/learn/quiz.ts`, decision 0452), as the page gets it: never its
 * answer, which only the server keeps. `choice`: a question and its choices. `line`: a question
 * about a block of code, whose lines are the choices; `pick` lists the lines that may be picked,
 * counted in the block from 0.
 */
export type QuizBlock =
	| { kind: "quiz"; id: string; ask: "choice"; question: Inline[]; choices: Inline[][] }
	| { kind: "quiz"; id: string; ask: "line"; question: Inline[]; code: CodeBlock; pick: number[] };

/**
 * An expected change of a Sikai exercise's step (`scripts/learn/exercise.ts`, decision 0453): one
 * hunk of `file`, its lines in `code` with each line's `ops` (kept, added, removed) and `numbers`
 * (the line in the file once changed; null for a removed line, and for a shared list's lines, whose
 * place depends on the learner's file). Once the course is built it carries `lines`, its tokens.
 */
export type ChangeBlock = {
	kind: "change";
	file: string;
	lang: string;
	code: string;
	ops: Array<"keep" | "add" | "remove">;
	numbers: Array<number | null>;
	lines?: [kind: number, text: string][][];
};

/** A block of a lesson. */
export type Block =
	| { kind: "heading"; level: number; id: string; text: string }
	| { kind: "paragraph"; text: Inline[] }
	| { kind: "list"; ordered: boolean; items: Inline[][] }
	| { kind: "table"; head: Inline[][]; rows: Inline[][][] }
	| { kind: "quote"; text: Inline[] }
	| CodeBlock
	| QuizBlock
	| ChangeBlock
	| FlowBlock
	| GlossaryBlock;

/** A heading's anchor: lower case, words joined by dashes ("Build a feature" gives "build-a-feature"). */
export function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/`/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** One line's inline runs. */
export function parseInline(text: string): Inline[] {
	const runs: Inline[] = [];
	let last = 0;
	for (const match of text.matchAll(INLINE)) {
		const index = match.index ?? 0;
		if (index > last) runs.push({ kind: "text", text: text.slice(last, index) });
		if (match[1] !== undefined) runs.push({ kind: "code", text: match[1] });
		else if (match[2] !== undefined) runs.push({ kind: "strong", text: match[2] });
		else runs.push({ kind: "link", text: match[3] ?? "", href: match[4] ?? "" });
		last = index + match[0].length;
	}
	if (last < text.length) runs.push({ kind: "text", text: text.slice(last) });
	return runs;
}

const cells = (line: string) =>
	line
		.trim()
		.replace(/^\||\|$/g, "")
		.split(/(?<!\\)\|/)
		.map((cell) => parseInline(cell.trim().replace(/\\\|/g, "|")));

/** What a line `<!-- doc: <file>#<heading> -->` or `<!-- table: <name> -->` puts in the path. */
export type Embed = (kind: "doc" | "table", target: string) => Block[];

/** What a fenced block ```` ```quiz <id> ```` puts in a lesson: `info` is the rest of its first line, `body` its lines. */
export type Quiz = (info: string, body: string[]) => Block;

/**
 * The fenced blocks only Sikai's lessons have: a quiz (decision 0452), an exercise's start,
 * expected changes, messages, migration and commands (decision 0453), a flow and a glossary (0467).
 */
export const SIKAI_FENCES: ReadonlySet<string> = new Set([
	"quiz",
	"exercise",
	"change",
	"messages",
	"migration",
	"check",
	"flow",
	"glossary",
]);

/** What a fenced block of `SIKAI_FENCES` puts in a lesson: `kind` its name, `info` the rest of its first line, `body` its lines. */
export type Fenced = (kind: string, info: string, body: string[]) => Block[];

/**
 * The blocks of a Markdown text. `include` resolves a line `<!-- code: <file>#<marker> -->` into a
 * code block (the path's code comes from the real files, so it cannot go stale); `embed` resolves
 * `<!-- doc: … -->` (a guide's section) and `<!-- table: … -->` (a table built from the repository);
 * `fenced` the fenced blocks of `SIKAI_FENCES` (a quiz, an exercise's), which only Sikai's lessons have.
 */
export function parseMarkdown(
	text: string,
	include: (target: string) => Block,
	embed?: Embed,
	fenced?: Fenced,
): Block[] {
	// A layer's strip marker at a line's end (`<!-- @taskline -->`, for `pnpm strip-demo`) is not text.
	const lines = text
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((line) => line.replace(/\s*<!--\s*@[\w-]+\s*-->\s*$/, ""));
	const blocks: Block[] = [];
	let index = 0;
	const isBlank = (line: string | undefined) => line === undefined || line.trim() === "";
	const startsBlock = (line: string) => /^(#{1,6} |```|> |\||- |\d+\. |<!--)/.test(line);
	while (index < lines.length) {
		const line = lines[index] ?? "";
		if (isBlank(line)) {
			index++;
			continue;
		}
		const heading = /^(#{1,6}) (.*)$/.exec(line);
		if (heading) {
			const title = (heading[2] ?? "").trim();
			blocks.push({ kind: "heading", level: (heading[1] ?? "#").length, id: slugify(title), text: title });
			index++;
			continue;
		}
		const fence = /^```(\w*)\s*(.*)$/.exec(line);
		if (fence) {
			const body: string[] = [];
			index++;
			while (index < lines.length && !(lines[index] ?? "").startsWith("```")) body.push(lines[index++] ?? "");
			index++;
			const kind = fence[1] ?? "";
			if (SIKAI_FENCES.has(kind)) {
				if (!fenced) throw new Error(`a \`\`\`${kind} ${fence[2] ?? ""} block, which only a lesson of Sikai may have`);
				blocks.push(...fenced(kind, fence[2] ?? "", body));
			} else blocks.push({ kind: "code", lang: kind || "text", code: body.join("\n") });
			continue;
		}
		const directive = /^<!--\s*(code|doc|table):\s*(\S+)\s*-->$/.exec(line.trim());
		if (directive) {
			const [, kind = "", target = ""] = directive;
			if (kind === "code") blocks.push(include(target));
			else if (embed) blocks.push(...embed(kind === "doc" ? "doc" : "table", target));
			else throw new Error(`no embed for <!-- ${kind}: ${target} -->`);
			index++;
			continue;
		}
		// A directive that doesn't parse (a heading's text in place of its id) would be dropped as a comment.
		const broken = /^<!--\s*(code|doc|table):/.exec(line.trim());
		if (broken) throw new Error(`${line.trim()}: a ${broken[1]} line takes one target with no spaces`);
		if (line.startsWith("<!--")) {
			while (index < lines.length && !(lines[index] ?? "").includes("-->")) index++;
			index++;
			continue;
		}
		if (line.startsWith("|")) {
			const rows: string[] = [];
			while (index < lines.length && (lines[index] ?? "").startsWith("|")) rows.push(lines[index++] ?? "");
			const [head = "", , ...body] = rows;
			blocks.push({ kind: "table", head: cells(head), rows: body.map(cells) });
			continue;
		}
		if (line.startsWith("> ")) {
			const quoted: string[] = [];
			while (index < lines.length && (lines[index] ?? "").startsWith("> "))
				quoted.push((lines[index++] ?? "").slice(2));
			blocks.push({ kind: "quote", text: parseInline(quoted.join(" ")) });
			continue;
		}
		const item = /^(- |\d+\. )/.exec(line);
		if (item) {
			const ordered = item[1] !== "- ";
			const items: string[] = [];
			while (index < lines.length) {
				const current = lines[index] ?? "";
				const next = /^(- |\d+\. )(.*)$/.exec(current);
				if (next) items.push(next[2] ?? "");
				else if (/^\s+\S/.test(current) && items.length > 0) items[items.length - 1] += ` ${current.trim()}`;
				else break;
				index++;
			}
			blocks.push({ kind: "list", ordered, items: items.map(parseInline) });
			continue;
		}
		const paragraph: string[] = [];
		while (index < lines.length && !isBlank(lines[index]) && !startsBlock(lines[index] ?? ""))
			paragraph.push((lines[index++] ?? "").trim());
		blocks.push({ kind: "paragraph", text: parseInline(paragraph.join(" ")) });
	}
	return blocks;
}
