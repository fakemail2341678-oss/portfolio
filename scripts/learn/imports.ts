/**
 * Sikai's tables of what the code takes from each package (decision 0462): `<!-- table: imports -->`
 * lists every package of `package.json` with the files that import it and its most imported names,
 * and `<!-- table: imports:<package> -->` every name one package gives the code. Both are counted
 * from the syntax trees on each build, so a lesson about a package can't fall behind the code.
 */
import ts from "typescript";
import type { Tree } from "../standard/tree.ts";
import { type Block, type Inline, parseInline } from "./markdown.ts";
import { manifestPackages, PACKAGE_FILE } from "./packages.ts";

/** One name a package gives the code: the module it comes from, whether only as a type, and the files that take it. */
export type Imported = { from: string; name: string; types: boolean; files: string[] };

/** The package a module specifier names, or none for the repository's own modules and Node's. */
export function packageOf(specifier: string): string | undefined {
	if (/^(\.|@\/|#|virtual:|node:)/.test(specifier)) return undefined;
	const parts = specifier.split("/");
	return parts.slice(0, specifier.startsWith("@") ? 2 : 1).join("/");
}

/** The code counted: every TypeScript and JavaScript file but declarations and the generated route tree. */
const counted = (file: string) =>
	/\.(tsx?|mjs)$/.test(file) && !file.endsWith(".d.ts") && file !== "src/routeTree.gen.ts";

/** Where the `import` or `export` keyword before a position starts, as a word of its own; -1 when there is none. */
function keywordBefore(text: string, position: number): number {
	for (let at = position; at > 0; ) {
		const found = Math.max(text.lastIndexOf("import", at - 1), text.lastIndexOf("export", at - 1));
		if (found < 0 || !/\w/.test(`${text[found - 1] ?? ""}${text[found + 6] ?? ""}`)) return found;
		at = found;
	}
	return -1;
}

/** The names one statement takes from a module: `*` for the whole module, `""` for one imported for its effect. */
function namesOf(statement: string): Array<{ name: string; types: boolean }> {
	if (/^import\s*\(/.test(statement)) return [{ name: "*", types: false }];
	const [node] = ts.createSourceFile("statement.ts", `${statement};`, ts.ScriptTarget.Latest).statements;
	if (node && ts.isImportDeclaration(node)) {
		const clause = node.importClause;
		if (!clause) return [{ name: "", types: false }];
		const types = clause.phaseModifier === ts.SyntaxKind.TypeKeyword;
		const bindings = clause.namedBindings;
		return [
			...(clause.name ? [{ name: "default", types }] : []),
			...(bindings && ts.isNamespaceImport(bindings) ? [{ name: "*", types }] : []),
			...(bindings && ts.isNamedImports(bindings)
				? bindings.elements.map((item) => ({
						name: (item.propertyName ?? item.name).text,
						types: types || item.isTypeOnly,
					}))
				: []),
		];
	}
	if (node && ts.isExportDeclaration(node)) {
		const clause = node.exportClause;
		if (!clause || ts.isNamespaceExport(clause)) return [{ name: "*", types: node.isTypeOnly }];
		return clause.elements.map((item) => ({
			name: (item.propertyName ?? item.name).text,
			types: node.isTypeOnly || item.isTypeOnly,
		}));
	}
	return [];
}

// learn:start scan
/**
 * Every name the code takes from each package: imports, re-exports and `import()`. TypeScript's
 * scanner finds each module a file names (strings and comments skipped), and only a package's
 * statement is parsed: parsing every file whole took three seconds.
 */
export function scanImports(tree: Tree): Map<string, Imported[]> {
	const found = new Map<string, Map<string, Imported>>();
	for (const file of tree.files.filter(counted)) {
		const text = tree.read(file);
		for (const module of ts.preProcessFile(text, true, true).importedFiles) {
			const owner = packageOf(module.fileName);
			const start = keywordBefore(text, module.pos);
			if (!owner || start < 0) continue;
			const names = found.get(owner) ?? new Map<string, Imported>();
			found.set(owner, names);
			for (const { name, types } of namesOf(text.slice(start, module.pos + module.fileName.length + 2))) {
				const key = `${module.fileName} ${name}`;
				const entry = names.get(key) ?? { from: module.fileName, name, types, files: [] };
				entry.types &&= types;
				if (!entry.files.includes(file)) entry.files.push(file);
				names.set(key, entry);
			}
		}
	}
	return new Map([...found].map(([name, names]) => [name, [...names.values()]]));
}
// learn:end scan

const scans = new WeakMap<Tree, Map<string, Imported[]>>();

/**
 * The scan of a tree, once per tree, with a module whose package isn't in the manifest counted
 * under its `@types/` package (k6's modules come from k6 itself). Throws for any other.
 */
export function packageImports(tree: Tree): Map<string, Imported[]> {
	const cached = scans.get(tree);
	if (cached) return cached;
	const declared = new Set(manifestPackages(tree).map((entry) => entry.name));
	const result = new Map<string, Imported[]>();
	for (const [name, names] of scanImports(tree)) {
		const types = `@types/${name.replace(/^@/, "").replace("/", "__")}`;
		const owner = declared.has(name) ? name : declared.has(types) ? types : undefined;
		if (!owner) throw new Error(`imports: ${names[0]?.files[0]} imports ${name}, which ${PACKAGE_FILE} doesn't list`);
		result.set(owner, [...(result.get(owner) ?? []), ...names]);
	}
	scans.set(tree, result);
	return result;
}

/** The files of a package's names, the app's own first. */
const filesOf = (names: ReadonlyArray<Imported>) => [...new Set(names.flatMap((entry) => entry.files))].sort(byFile);

const byFile = (a: string, b: string) =>
	Number(!a.startsWith("src/")) - Number(!b.startsWith("src/")) || a.localeCompare(b);

/** A name as code shows it: `default`, `* as …` for the whole module, `import "…"` for one imported for its effect. */
const label = (entry: Imported): Inline[] => [
	{ kind: "code", text: entry.name === "*" ? "* as …" : entry.name || `import "${entry.from}"` },
];

/** Most imported first, then by name. */
const byUse = (a: Imported, b: Imported) => b.files.length - a.files.length || a.name.localeCompare(b.name);

/** A package's names with those of its subpaths merged: `z` from `zod` and from `zod/v4` is one name. */
function mergedNames(names: ReadonlyArray<Imported>): Imported[] {
	const merged = new Map<string, Imported>();
	for (const entry of names) {
		const key = entry.name || entry.from;
		const seen = merged.get(key);
		merged.set(
			key,
			seen
				? { ...seen, types: seen.types && entry.types, files: [...new Set([...seen.files, ...entry.files])] }
				: entry,
		);
	}
	return [...merged.values()];
}

/** `<!-- table: imports -->`: every package of the manifest, the files and names that take it, its four most imported names. */
export function importsTable(tree: Tree): Block {
	const imports = packageImports(tree);
	const rows = manifestPackages(tree)
		.map((entry) => ({ name: entry.name, names: mergedNames(imports.get(entry.name) ?? []) }))
		.map((entry) => ({ ...entry, files: filesOf(entry.names).length }))
		.sort((a, b) => b.files - a.files || a.name.localeCompare(b.name));
	return {
		kind: "table",
		head: ["Package", "Files", "Names", "Most imported"].map((text) => parseInline(text)),
		rows: rows.map((entry) => [
			[{ kind: "code", text: entry.name }],
			[{ kind: "text", text: entry.files ? String(entry.files) : "–" }],
			[{ kind: "text", text: entry.files ? String(entry.names.length) : "–" }],
			entry.files
				? [...entry.names]
						.sort(byUse)
						.slice(0, 4)
						.flatMap((name, index) => [
							...(index ? [{ kind: "text", text: ", " } as const] : []),
							...label(name),
							{ kind: "text", text: ` (${name.files.length})` } as const,
						])
				: parseInline("Not imported: a command, a config, a stylesheet or the type checker uses it"),
		]),
	};
}

/** `<!-- table: imports:<package> -->`: each name the code takes from one package, as a value or only as a type, how many files, the first. */
export function packageImportsTable(tree: Tree, name: string): Block {
	if (!manifestPackages(tree).some((entry) => entry.name === name))
		throw new Error(`table: imports:${name}: no package ${name} in ${PACKAGE_FILE}`);
	const names = [...(packageImports(tree).get(name) ?? [])].sort(byUse);
	if (names.length === 0) throw new Error(`table: imports:${name}: no code imports ${name}`);
	const modules = new Set(names.map((entry) => entry.from)).size > 1;
	return {
		kind: "table",
		head: ["Name", ...(modules ? ["From"] : []), "As", "Files", "First"].map((text) => parseInline(text)),
		rows: names.map((entry) => [
			label(entry),
			...(modules ? [[{ kind: "code", text: entry.from } as const]] : []),
			[{ kind: "text", text: entry.types ? "type" : "value" }],
			[{ kind: "text", text: String(entry.files.length) }],
			[{ kind: "code", text: [...entry.files].sort(byFile)[0] ?? "" }],
		]),
	};
}
