import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { withIcon } from "../../scripts/lib/feature-templates";
import {
	LAYERS,
	type Layer,
	LEGACY_MARKER,
	markerProblems,
	RECORDS,
	SHARED,
	stripLayer,
	TEXT,
	TOOL,
} from "../../scripts/lib/strip-markers";

/** Every tracked text file `pnpm strip-demo` would read (scripts/strip-demo.ts). */
const files = () =>
	execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
		.split("\0")
		.filter((file) => file && TEXT.test(file) && !RECORDS.test(file) && existsSync(file) && statSync(file).isFile())
		.map((file) => ({ file, content: readFileSync(file, "utf8") }));

describe("strip-demo markers", () => {
	it("every block is balanced, per layer (and the script's own)", () => {
		const problems = files().flatMap(({ file, content }) =>
			[...LAYERS, TOOL].flatMap((layer) => markerProblems(content, layer).map((problem) => `${file} ${problem}`)),
		);
		expect(problems).toEqual([]);
	});

	it("no Part 3 `demo` marker is left (they became portfolio markers, or core)", () => {
		expect(
			files()
				.filter(({ content }) => LEGACY_MARKER.test(content))
				.map(({ file }) => file),
		).toEqual([]);
	});

	it("removes a layer's blocks and lines, and leaves prose and other layers alone", () => {
		const source = [
			'import { a } from "a";',
			'import { b } from "b"; // @portfolio',
			"// portfolio:start",
			"const onlyPortfolio = 1;",
			"// portfolio:end",
			"{/* apps:start */}",
			"<Apps />",
			"{/* apps:end */}",
			"A mention of `portfolio:start` in prose stays.",
			"| row | <!-- @portfolio -->",
		].join("\n");
		expect(stripLayer(source, "portfolio")).toBe(
			[
				'import { a } from "a";',
				"{/* apps:start */}",
				"<Apps />",
				"{/* apps:end */}",
				"A mention of `portfolio:start` in prose stays.",
			].join("\n"),
		);
		expect(stripLayer('import { a } from "a";', "portfolio")).toBeNull();
		expect(markerProblems("// portfolio:start\n// portfolio:start\n// portfolio:end", "portfolio")).toHaveLength(1);
		expect(markerProblems("// apps:end", "apps")).toHaveLength(1);
	});

	// CI's template rows strip every layer, or all but one: an import only a stripped block used
	// fails `pnpm check` there and nowhere else (e2e/harness/database.ts).
	it("leaves no import unused, whichever layers go", () => {
		// In a template row some layers are gone already: every cut takes them too, so a SHARED file
		// that names them goes once the rest of its layers go (decision 0413).
		const gone = LAYERS.filter((layer) => !existsSync(`src/features/${layer}`));
		const cuts: Layer[][] = [
			[...LAYERS],
			...LAYERS.map((layer) => [layer]),
			...LAYERS.map((kept) => LAYERS.filter((layer) => layer !== kept)),
		].map((cut) => [...new Set([...cut, ...gone])]);
		const problems = files()
			.filter(({ file }) => /\.[cm]?tsx?$/.test(file))
			.flatMap(({ file, content }) => {
				// Parsed only for a file a cut changes: most have no marker.
				let before: string[] | undefined;
				return cuts.flatMap((cut) => {
					// A file more than one layer uses goes whole once all of them go.
					const removed = SHARED.some(
						(shared) =>
							shared.paths.some((each) => file === each || file.startsWith(`${each}/`)) &&
							shared.layers.every((layer) => cut.includes(layer)),
					);
					if (removed) return [];
					const after = cut.reduce((text, layer) => stripLayer(text, layer) ?? text, content);
					if (after === content) return [];
					before ??= unusedImports(file, content);
					const known = before;
					return unusedImports(file, after)
						.filter((name) => !known.includes(name))
						.map((name) => `${file}: "${name}" is unused once ${cut.join(", ")} go`);
				});
			});
		expect([...new Set(problems)]).toEqual([]);
		// About 13 s alone; v8 coverage (`pnpm test:coverage`) slows it past the 15 s default.
	}, 60_000);

	// new:feature adds its section's icon to the import of feature-sections.ts (sections.ts until
	// decision 0454); once a layer went, the name before it could carry a `// @layer` comment, and
	// Biome commented the icon out.
	it("lets new:feature add its icon to the admin sections, whichever layers went", () => {
		const sections = readFileSync("src/features/admin/lib/feature-sections.ts", "utf8");
		const cuts: Layer[][] = [[], [...LAYERS], ...LAYERS.map((kept) => LAYERS.filter((layer) => layer !== kept))];
		const problems = cuts.flatMap((cut) => {
			const stripped = cut.reduce((text, layer) => stripLayer(text, layer) ?? text, sections);
			const sorted = execFileSync(
				process.execPath,
				[
					"node_modules/@biomejs/biome/bin/biome",
					"check",
					"--write",
					"--stdin-file-path=src/features/admin/lib/feature-sections.ts",
				],
				{ input: withIcon(stripped, "FolderIcon"), encoding: "utf8" },
			);
			// Imported, not commented out: the names of the import, without their comments.
			const names = /import \{([^}]*)\} from "lucide-react"/.exec(sorted)?.[1]?.replace(/\/\/.*$/gm, "") ?? "";
			return names.split(",").some((name) => name.trim() === "FolderIcon") ? [] : [cut.join(", ") || "nothing"];
		});
		expect(problems, "the cuts after which the icon is lost").toEqual([]);
	});

	// strip-demo keeps every message the remaining source names, comments included: a Kharcha
	// message in a shared file's doc comment outlived Kharcha.
	it("names a layer's message in shared code only inside the layer's markers", () => {
		const shared = /^src\/(?:components|lib|hooks|middleware|server\/db|server\/http)\//;
		const prefix: Partial<Record<Layer, string>> = {
			portfolio: "portfolio",
			taskline: "taskline",
			marquee: "marquee",
			chaal: "chaal",
			kharcha: "kharcha",
		};
		const problems = files()
			.filter(({ file }) => shared.test(file))
			.flatMap(({ file, content }) =>
				Object.entries(prefix).flatMap(([layer, name]) =>
					new RegExp(`\\bm\\.${name}_\\w+`).test(stripLayer(content, layer) ?? content) ? [`${file}: ${layer}`] : [],
				),
			);
		expect(problems).toEqual([]);
	});

	// A shared file leaves with the last of its layers: the portfolio and Marquee's admin came to use
	// src/server/db/quota.ts, and a project that kept only the portfolio lost it (decision 0363).
	it("lists, for each file the script shares between layers, every layer whose code imports it", () => {
		const shared: ReadonlyArray<{ paths: string[]; layers: ReadonlyArray<string> }> = SHARED;
		expect(shared.length).toBeGreaterThan(3);
		const all = files();
		const layerOf = (file: string) =>
			LAYERS.find((layer) => new RegExp(`^(?:src|tests|e2e)/(?:.*/)?(?:_?${layer})(?:[-/]|\\.)`).test(file));
		const problems = shared.flatMap(({ paths, layers }) =>
			paths
				.filter((path) => path.startsWith("src/"))
				.flatMap((path) => {
					const alias = `@/${path.slice("src/".length).replace(/\.tsx?$/, "")}`;
					return all
						.filter(({ file, content }) => file !== path && content.includes(`"${alias}"`))
						.map(({ file }) => ({ file, layer: layerOf(file) }))
						.filter(({ layer }) => layer !== undefined && !layers.includes(layer))
						.map(({ file, layer }) => `${path}: ${file} is ${layer}'s`);
				}),
		);
		expect(problems).toEqual([]);
	});

	// A layer's tests leave with it: tests/unit/kharcha-predict.test.ts stayed behind.
	it("lists every test named after a layer in that layer's paths, or a folder of them", () => {
		const script = ["scripts/strip-demo.ts", "scripts/lib/strip-layers.ts"]
			.map((each) => readFileSync(each, "utf8"))
			.join("\n");
		const listed = (file: string) => {
			const parts = file.split("/");
			return parts.some((_, index) => script.includes(`"${parts.slice(0, index + 1).join("/")}"`));
		};
		const named = new RegExp(`^(?:tests|e2e)/(?:.*/)?(?:${LAYERS.join("|")})(?:-[^/]*)?\\.(?:test|spec)\\.tsx?$`);
		expect(
			files()
				.map(({ file }) => file)
				.filter((file) => named.test(file) && !listed(file)),
		).toEqual([]);
	});
});

/** The names a file imports and never uses (the check Biome's noUnusedImports makes). */
function unusedImports(file: string, content: string): string[] {
	const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, false, scriptKind(file));
	const imported: string[] = [];
	const used = new Set<string>();
	const visit = (node: ts.Node) => {
		if (ts.isImportDeclaration(node)) {
			const clause = node.importClause;
			if (clause?.name) imported.push(clause.name.text);
			const bindings = clause?.namedBindings;
			if (bindings && ts.isNamespaceImport(bindings)) imported.push(bindings.name.text);
			if (bindings && ts.isNamedImports(bindings)) for (const each of bindings.elements) imported.push(each.name.text);
			return;
		}
		if (ts.isIdentifier(node)) used.add(node.text);
		ts.forEachChild(node, visit);
	};
	visit(source);
	return imported.filter((name) => !used.has(name));
}

const scriptKind = (file: string) => (file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
