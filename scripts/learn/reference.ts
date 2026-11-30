/**
 * The Learn page's reference, built from the source: every export of the shared folders with its
 * signature, its doc comment, where it is used (the first use is its example), its guide and the
 * /dev/examples page that shows it. It reads text and syntax trees only, never app code.
 */
import ts from "typescript";
import { dirOf, exportsOf, parse, type Tree } from "../standard/tree.ts";
import { guideOf, inReference } from "./areas.ts";

/** What kind of thing an export is, for the reference's badge. */
export type EntryKind = "component" | "hook" | "function" | "class" | "constant" | "type";

/** One use of an export: the file, the line and the line's code. */
export type Use = { file: string; line: number; code: string };

/** A doc comment's parts: prose (with inline `code`) and indented code examples. */
export type DocPart = { kind: "text"; text: string } | { kind: "code"; code: string };

/** One export of the reference. `id` is its anchor on the page. */
export type Entry = {
	id: string;
	name: string;
	kind: EntryKind;
	file: string;
	line: number;
	/** How code imports it: `@/lib/query` for src, the path for tests and scripts. */
	from: string;
	signature: string;
	doc: DocPart[];
	guide: string;
	/** The /dev/examples pages that import it (slugs). */
	examples: string[];
	/** How many files outside the reference import it, and the first of them (the example). */
	usedBy: number;
	use?: Use;
};

/** A folder of the reference with its exports. */
export type Area = { id: string; folder: string; guide: string; entries: Entry[] };

const MAX_SIGNATURE_LINES = 12;

/** Lines of a comment that are for tools, not readers. */
const TOOL_LINE = /^(biome-ignore|@ts-expect-error|eslint-disable)/;

/**
 * The comments above a declaration as parts: prose joined into paragraphs, and runs of indented
 * lines (the comment's examples) as code.
 */
export function docOf(source: ts.SourceFile, node: ts.Node): DocPart[] {
	const lines: string[] = [];
	for (const range of ts.getLeadingCommentRanges(source.text, node.getFullStart()) ?? []) {
		const raw = source.text.slice(range.pos, range.end);
		const body =
			range.kind === ts.SyntaxKind.MultiLineCommentTrivia
				? raw
						.replace(/^\/\*+/, "")
						.replace(/\*+\/$/, "")
						.split("\n")
						.map((line) => line.replace(/^\s*\* ?/, ""))
				: [raw.replace(/^\/\/ ?/, "")];
		lines.push(...body.filter((line) => !TOOL_LINE.test(line.trim())));
	}
	const parts: DocPart[] = [];
	for (const line of lines) {
		const last = parts.at(-1);
		if (/^(\t| {2})/.test(line) && line.trim()) {
			const code = line.replace(/^(\t| {2})/, "").replace(/\t/g, "  ");
			if (last?.kind === "code") last.code += `\n${code}`;
			else parts.push({ kind: "code", code });
		} else if (!line.trim()) {
			if (last?.kind === "text" && last.text) parts.push({ kind: "text", text: "" });
		} else if (last?.kind === "text") last.text = last.text ? `${last.text} ${line.trim()}` : line.trim();
		else parts.push({ kind: "text", text: line.trim() });
	}
	return parts.filter((part) => (part.kind === "text" ? part.text : part.code.trim()));
}

/** `src/lib/list/url.ts` gives "@/lib/list/url"; tests and scripts keep their path. */
export function importPath(file: string): string {
	const bare = file.replace(/\.tsx?$/, "").replace(/\/index$/, "");
	return bare.startsWith("src/") ? `@/${bare.slice(4)}` : bare;
}

/** The anchor of an export: its file and name, in lower case with dashes. */
export function entryId(file: string, name: string): string {
	return `${file.replace(/\.tsx?$/, "")}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/** The first lines of a declaration, tabs as two spaces. */
const clip = (text: string) => {
	const lines = text.replace(/\t/g, "  ").split("\n");
	return lines.length > MAX_SIGNATURE_LINES
		? `${lines.slice(0, MAX_SIGNATURE_LINES).join("\n")}\n  …`
		: lines.join("\n");
};

const isFunctionLike = (node: ts.Node | undefined): node is ts.ArrowFunction | ts.FunctionExpression =>
	!!node && (ts.isArrowFunction(node) || ts.isFunctionExpression(node));

/** The export's declaration without its body: what a caller needs to read. */
function signatureOf(source: ts.SourceFile, node: ts.Node, name: string): string {
	const text = (from: number, to: number) =>
		source.text
			.slice(from, to)
			.replace(/^export\s+/, "")
			.trim();
	const start = node.getStart(source);
	if (ts.isFunctionDeclaration(node)) return clip(text(start, node.body ? node.body.getStart(source) : node.end));
	if (ts.isClassDeclaration(node)) return clip(text(start, node.members.pos).replace(/\{$/, "").trim());
	if (ts.isVariableStatement(node)) {
		const declaration = node.declarationList.declarations.find(
			(item) => ts.isIdentifier(item.name) && item.name.text === name,
		);
		const initializer = declaration?.initializer;
		const head = node.declarationList.flags & ts.NodeFlags.Const ? "const" : "let";
		if (declaration?.type) return clip(`${head} ${name}: ${declaration.type.getText(source)}`);
		if (isFunctionLike(initializer)) {
			const body = initializer.body;
			return clip(`${head} ${name} = ${source.text.slice(initializer.getStart(source), body.getStart(source)).trim()}`);
		}
		if (initializer && ts.isCallExpression(initializer))
			return `${head} ${name} = ${initializer.expression.getText(source)}(…)`;
		const value = initializer?.getText(source) ?? "";
		return `${head} ${name} = ${value.length > 80 || value.includes("\n") ? "…" : value}`;
	}
	return clip(text(start, node.end));
}

function kindOf(node: ts.Node, name: string): EntryKind {
	if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) return "type";
	if (ts.isClassDeclaration(node)) return "class";
	const callable =
		ts.isFunctionDeclaration(node) ||
		(ts.isVariableStatement(node) &&
			node.declarationList.declarations.some((item) => isFunctionLike(item.initializer)));
	if (/^use[A-Z]/.test(name)) return "hook";
	if (callable && /^[A-Z]/.test(name)) return "component";
	return callable ? "function" : "constant";
}

/** Where an import specifier points, as a file of the tree (or undefined). */
export function resolve(from: string, specifier: string, files: ReadonlySet<string>): string | undefined {
	let bare: string;
	if (specifier.startsWith("@/")) bare = `src/${specifier.slice(2)}`;
	else if (specifier.startsWith(".")) {
		const parts = `${dirOf(from)}/${specifier}`.split("/");
		const out: string[] = [];
		for (const part of parts) {
			if (part === "..") out.pop();
			else if (part !== ".") out.push(part);
		}
		bare = out.join("/");
	} else return undefined;
	bare = bare.replace(/\.tsx?$/, "");
	for (const candidate of [`${bare}.ts`, `${bare}.tsx`, `${bare}/index.ts`, `${bare}/index.tsx`])
		if (files.has(candidate)) return candidate;
	return undefined;
}

const IMPORT = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"([^"]+)"/g;

/** Who imports what: `file#name` to the files that import it. */
function importIndex(tree: Tree, files: ReadonlySet<string>) {
	const importers = new Map<string, string[]>();
	for (const file of tree.files) {
		if (!/\.tsx?$/.test(file) || file.endsWith(".d.ts") || !/^(src|tests|scripts|e2e)\//.test(file)) continue;
		for (const match of tree.read(file).matchAll(IMPORT)) {
			const target = resolve(file, match[2] ?? "", files);
			if (!target || !inReference(target)) continue;
			for (const raw of (match[1] ?? "").split(",")) {
				const name = raw
					.trim()
					.replace(/^type\s+/, "")
					.split(/\s+as\s+/)[0];
				if (!name) continue;
				const key = `${target}#${name}`;
				const list = importers.get(key) ?? [];
				list.push(file);
				importers.set(key, list);
			}
		}
	}
	return importers;
}

/** The example page a file belongs to: `src/routes/dev/examples/<slug>…`, or the page that imports it. */
function exampleSlugs(tree: Tree, files: ReadonlySet<string>): Map<string, string> {
	const slugs = new Map<string, string>();
	for (const file of tree.files) {
		const match = /^src\/routes\/dev\/examples\/([a-z-]+)(\/|\.tsx$)/.exec(file);
		if (!match || match[1] === "index" || match[1] === "route") continue;
		const slug = match[1] ?? "";
		slugs.set(file, slug);
		for (const imported of tree.read(file).matchAll(/from\s+"([^"]+)"/g)) {
			const target = resolve(file, imported[1] ?? "", files);
			if (target?.startsWith("src/features/dev/")) slugs.set(target, slug);
		}
	}
	return slugs;
}

/** The files that show a use best come first: Test CRUD, then features and routes, then the rest. */
const useRank = (file: string) =>
	file.includes("test-crud") ? 0 : file.startsWith("src/features/") || file.startsWith("src/routes/") ? 1 : 2;

function firstUse(tree: Tree, file: string, name: string): Use | undefined {
	const lines = tree.read(file).split("\n");
	const word = new RegExp(`\\b${name}\\b`);
	let inImport = false;
	for (const [index, line] of lines.entries()) {
		if (/^import\s/.test(line)) inImport = !/from\s+"[^"]+";?\s*$/.test(line);
		else if (inImport) {
			if (/from\s+"[^"]+";?\s*$/.test(line)) inImport = false;
		} else if (word.test(line)) return { file, line: index + 1, code: line.trim() };
	}
	return undefined;
}

/** The reference: one area per folder, its exports in source order. */
export function buildReference(tree: Tree): Area[] {
	const files = new Set(tree.files);
	const importers = importIndex(tree, files);
	const slugs = exampleSlugs(tree, files);
	const areas = new Map<string, Area>();
	for (const file of tree.files) {
		if (!inReference(file)) continue;
		const source = parse(tree, file);
		for (const item of exportsOf(tree, file)) {
			if (!item.node) continue;
			const users = (importers.get(`${file}#${item.name}`) ?? []).filter((user) => !inReference(user));
			const examples = [
				...new Set(users.map((user) => slugs.get(user)).filter((slug): slug is string => !!slug)),
			].sort();
			const ranked = [...users].sort((a, b) => useRank(a) - useRank(b) || a.localeCompare(b));
			const use = ranked.map((user) => firstUse(tree, user, item.name)).find((found) => found);
			const folder = dirOf(file);
			const area = areas.get(folder) ?? {
				id: folder.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
				folder,
				guide: guideOf(file),
				entries: [],
			};
			area.entries.push({
				id: entryId(file, item.name),
				name: item.name,
				kind: kindOf(item.node, item.name),
				file,
				line: item.line,
				from: importPath(file),
				signature: signatureOf(source, item.node, item.name),
				doc: docOf(source, item.node),
				guide: guideOf(file),
				examples,
				usedBy: new Set(users).size,
				...(use ? { use } : {}),
			});
			areas.set(folder, area);
		}
	}
	// The source first, then the tests' helpers, then the scripts.
	const rank = (folder: string) => (folder.startsWith("src/") ? 0 : folder.startsWith("tests/") ? 1 : 2);
	return [...areas.values()].sort((a, b) => rank(a.folder) - rank(b.folder) || a.folder.localeCompare(b.folder));
}
