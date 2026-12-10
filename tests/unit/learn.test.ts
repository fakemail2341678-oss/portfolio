import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEARN_TOKEN_KINDS, type LearnRoutePage } from "@/features/learn/schema";
import { AREA_GUIDES, guideOf, inReference } from "../../scripts/learn/areas";
import { buildCourse } from "../../scripts/learn/course";
import { highlight, TOKEN_KINDS } from "../../scripts/learn/highlight";
import { buildLearn, learnTree } from "../../scripts/learn/learn";
import { parseInline, parseMarkdown } from "../../scripts/learn/markdown";
import { placeNotes, readNotes } from "../../scripts/learn/notes";
import { manifestPackages, PACKAGE_USES } from "../../scripts/learn/packages";
import { buildPages, optionText, PAGE_GUIDES, routeFiles } from "../../scripts/learn/pages";
import { excerpt, guideSection } from "../../scripts/learn/path";
import { buildReference, entryId, importPath } from "../../scripts/learn/reference";
import { testPurpose } from "../../scripts/learn/tests";
import { RULES } from "../../scripts/standard/rules";
import { memoryTree } from "../../scripts/standard/tree";

/**
 * The Learn course's generator (scripts/learn, decisions 0316, 0447): the Markdown it reads, the
 * course and its lessons, the code it takes from markers with its tokens and line notes, the
 * reference it builds from the shared folders' exports, and the routes the devtools' "This page"
 * shows (decision 0317).
 */

const noInclude = () => {
	throw new Error("no include expected");
};

describe("markdown", () => {
	it("reads inline code, bold and links", () => {
		expect(parseInline("Use `ensureQuery` in **every** loader, see [the guide](docs/guides/crud.md).")).toEqual([
			{ kind: "text", text: "Use " },
			{ kind: "code", text: "ensureQuery" },
			{ kind: "text", text: " in " },
			{ kind: "strong", text: "every" },
			{ kind: "text", text: " loader, see " },
			{ kind: "link", text: "the guide", href: "docs/guides/crud.md" },
			{ kind: "text", text: "." },
		]);
	});

	it("reads headings, lists, tables, quotes and fenced code", () => {
		const text = [
			"## A request, end to end",
			"",
			"1. First",
			"   continued",
			"2. Second",
			"",
			"| Need | Way |",
			"| --- | --- |",
			"| A list | `listSchema` |",
			"",
			"> Note",
			"",
			"```ts",
			"const a = 1;",
			"```",
			"",
			"A paragraph",
			"on two lines.",
		].join("\n");
		const blocks = parseMarkdown(text, noInclude);
		expect(blocks.map((block) => block.kind)).toEqual(["heading", "list", "table", "quote", "code", "paragraph"]);
		expect(blocks[0]).toMatchObject({ level: 2, id: "a-request-end-to-end" });
		expect(blocks[1]).toMatchObject({ ordered: true, items: [[{ text: "First continued" }], [{ text: "Second" }]] });
		expect(blocks[2]).toMatchObject({ head: [[{ text: "Need" }], [{ text: "Way" }]] });
		expect(blocks[4]).toEqual({ kind: "code", lang: "ts", code: "const a = 1;" });
		expect(blocks[5]).toEqual({ kind: "paragraph", text: [{ kind: "text", text: "A paragraph on two lines." }] });
	});

	it("drops a layer's strip marker at a line's end", () => {
		// Built here: written whole, the marker is one pnpm strip-demo acts on in this file.
		const marker = ["<!--", "@taskline", "-->"].join(" ");
		expect(parseMarkdown(`- **Taskline** ${marker}`, noInclude)).toEqual([
			{ kind: "list", ordered: false, items: [[{ kind: "strong", text: "Taskline" }]] },
		]);
	});

	it("hands a code directive to include, and skips other comments", () => {
		const blocks = parseMarkdown("<!-- a note -->\n<!-- code: a.ts#x -->", (target) => ({
			kind: "code",
			lang: "ts",
			code: target,
		}));
		expect(blocks).toEqual([{ kind: "code", lang: "ts", code: "a.ts#x" }]);
	});

	it("hands doc and table directives to embed, and refuses them without one", () => {
		const seen: string[] = [];
		const blocks = parseMarkdown("<!-- doc: a.md#b -->\n<!-- table: c -->", noInclude, (kind, target) => {
			seen.push(`${kind} ${target}`);
			return [{ kind: "paragraph", text: [{ kind: "text", text: target }] }];
		});
		expect(seen).toEqual(["doc a.md#b", "table c"]);
		expect(blocks).toHaveLength(2);
		expect(() => parseMarkdown("<!-- table: c -->", noInclude)).toThrow("no embed");
		// A heading's text in place of its id was dropped as a comment, leaving the section empty.
		expect(() => parseMarkdown("<!-- doc: a.md#Which writes -->", noInclude, () => [])).toThrow(
			"takes one target with no spaces",
		);
	});
});

describe("a guide's section", () => {
	const tree = memoryTree({
		"docs/guides/a.md": [
			"# A",
			"## First",
			"Before.",
			"## Second",
			"See [crud](crud.md) and [web](https://example.com).",
			"### Inside",
			"| x |",
			"| --- |",
			"| [up](../learn.md) |",
			"## Third",
			"After.",
		].join("\n"),
	});

	it("takes the blocks under a heading up to the next of its level, links from the root", () => {
		const blocks = guideSection(tree, "docs/guides/a.md#second");
		expect(blocks.map((block) => block.kind)).toEqual(["paragraph", "heading", "table"]);
		expect(blocks[0]).toMatchObject({
			text: [
				{ text: "See " },
				{ href: "docs/guides/crud.md" },
				{ text: " and " },
				{ href: "https://example.com" },
				{ text: "." },
			],
		});
		expect(blocks[1]).toMatchObject({ level: 3, text: "Inside" });
		expect(blocks[2]).toMatchObject({ rows: [[[{ href: "docs/learn.md" }]]] });
	});

	it("throws for a file or heading that is not there", () => {
		expect(() => guideSection(tree, "docs/guides/b.md#second")).toThrow("no file");
		expect(() => guideSection(tree, "docs/guides/a.md#fourth")).toThrow("no heading");
	});
});

describe("a test file's purpose", () => {
	it("is the first paragraph of the comment before the first test", () => {
		const source = [
			"// @vitest-environment jsdom",
			'import { a } from "a";',
			"/**",
			" * What a does,",
			" * on two lines.",
			" *",
			" * More detail.",
			" */",
			'describe("a", () => {});',
		].join("\n");
		expect(testPurpose(source)).toBe("What a does, on two lines.");
	});

	it("falls back to the first describe", () => {
		expect(testPurpose('import x from "x";\ndescribe("makeThing", () => {});')).toBe("makeThing");
	});
});

describe("excerpt", () => {
	const source = [
		"const before = 0;",
		"\t// learn:start demo",
		"\tfunction demo() {",
		"\t\treturn 1;",
		"\t}",
		"\t// learn:end demo",
	].join("\n");

	it("takes the lines between the markers, dedented, tabs as two spaces", () => {
		expect(excerpt(source, "demo")).toBe("function demo() {\n  return 1;\n}");
	});

	it("is undefined for a marker that is not there", () => {
		expect(excerpt(source, "gone")).toBeUndefined();
	});

	it("blanks another region's markers inside it, so the lines after them keep their numbers", () => {
		const nested = [
			"// learn:start outer",
			"a();",
			"// learn:start inner",
			"b();",
			"// learn:end inner",
			"c();",
			"// learn:end outer",
		];
		expect(excerpt(nested.join("\n"), "outer")?.split("\n")).toEqual(["a();", "", "b();", "", "c();"]);
	});
});

describe("the reference", () => {
	const tree = memoryTree({
		"src/lib/thing.ts": [
			"/**",
			" * Makes a thing.",
			" *",
			" *   makeThing(1)",
			" */",
			"export function makeThing(size: number): Thing {",
			"\treturn { size };",
			"}",
			"/** A thing. */",
			"export type Thing = { size: number };",
			"export const undocumented = 1;",
		].join("\n"),
		"src/components/ui/button.tsx": "export const Button = 1;",
		"src/features/a/use.ts": 'import { makeThing } from "@/lib/thing";\nconst t = makeThing(2);',
		"src/routes/dev/examples/things.tsx": 'import { makeThing } from "@/lib/thing";\nmakeThing(3);',
	});

	it("lists every export of the shared folders with its signature, doc, uses and example", () => {
		const [area, ...rest] = buildReference(tree);
		expect(rest).toEqual([]);
		expect(area?.folder).toBe("src/lib");
		const [make, thing, undocumented] = area?.entries ?? [];
		expect(make).toMatchObject({
			id: "src-lib-thing-makething",
			kind: "function",
			from: "@/lib/thing",
			signature: "function makeThing(size: number): Thing",
			doc: [
				{ kind: "text", text: "Makes a thing." },
				{ kind: "code", code: "makeThing(1)" },
			],
			examples: ["things"],
			usedBy: 2,
			use: { file: "src/features/a/use.ts", line: 2, code: "const t = makeThing(2);" },
		});
		expect(thing).toMatchObject({ kind: "type", signature: "type Thing = { size: number };" });
		expect(undocumented).toMatchObject({ kind: "constant", doc: [], usedBy: 0 });
	});

	it("leaves out vendored shadcn files, tables, stories and tests", () => {
		expect(inReference("src/components/ui/button.tsx")).toBe(false);
		expect(inReference("src/server/db/schema/auth.ts")).toBe(false);
		expect(inReference("src/components/page/page.stories.tsx")).toBe(false);
		expect(inReference("src/server/db/list.ts")).toBe(true);
		expect(inReference("tests/utils/outcome.ts")).toBe(true);
	});

	it("names import paths and anchors", () => {
		expect(importPath("src/lib/list/index.ts")).toBe("@/lib/list");
		expect(importPath("tests/utils/outcome.ts")).toBe("tests/utils/outcome");
		expect(entryId("src/lib/query.ts", "ensureQuery")).toBe("src-lib-query-ensurequery");
	});

	it("points every folder at a guide that exists", () => {
		for (const [, guide] of AREA_GUIDES) expect(existsSync(guide), guide).toBe(true);
		expect(guideOf("src/lib/list/url.ts")).toBe("docs/guides/search-filters-masking.md");
		expect(guideOf("src/lib/anything.ts")).toBe("docs/guides/conventions.md");
	});
});

describe("highlighting", () => {
	it("gives each line its tokens, neighbours of one kind joined", () => {
		const [line = []] = highlight('const a = "b"; // c', "ts");
		const kind = (name: (typeof TOKEN_KINDS)[number]) => TOKEN_KINDS.indexOf(name);
		expect(line.map(([, text]) => text).join("")).toBe('const a = "b"; // c');
		expect(line).toContainEqual([kind("keyword"), "const "]);
		expect(line.find(([, text]) => text.includes('"b"'))?.[0]).toBe(kind("string"));
		expect(line.at(-1)).toEqual([kind("comment"), "// c"]);
	});

	it("keeps a language it does not read as plain lines", () => {
		expect(highlight("a\n\nb", "text")).toEqual([[[0, "a"]], [], [[0, "b"]]]);
	});

	it("names the kinds the page colours, in the same order", () => {
		expect([...TOKEN_KINDS]).toEqual([...LEARN_TOKEN_KINDS]);
	});
});

describe("line notes", () => {
	const code = ["const a = 1;", "const b = 2;", "", "function f() {", "  return a + b;", "}"];
	const notesFile = (body: string, all = false) =>
		memoryTree({
			"docs/manual/notes/x.md": [
				"# X",
				"Ignored before the first region.",
				"## src/x.ts#demo",
				all ? "<!-- lines: all -->" : "",
				body,
			].join("\n"),
		});
	const parse = (text: string) => parseMarkdown(text, noInclude);
	const place = (body: string, all = false) => {
		const region = readNotes(notesFile(body, all), parse, "docs/manual/notes").get("src/x.ts#demo");
		if (!region) throw new Error("no region");
		return placeNotes(region, code, 10);
	};

	it("places each note at its anchor and runs it to the next blank line or note", () => {
		const notes = place(["### `const a`", "The first.", "### /^function/ to `}`", "The function."].join("\n"));
		expect(notes.map(({ from, to }) => [from, to])).toEqual([
			[0, 2],
			[3, 6],
		]);
		expect(notes[0]?.blocks).toMatchObject([{ kind: "paragraph", text: [{ text: "The first." }] }]);
	});

	it("fails on an anchor that matches no line or several", () => {
		expect(() => place("### `const z`\nGone.")).toThrow("`const z` matches no line");
		expect(() => place("### `const`\nTwo.")).toThrow("matches lines 10, 11");
	});

	it("fails on notes that overlap or share a line, and on a note without text", () => {
		expect(() => place("### `const a` to `}`\nAll.\n### `function`\nInside.")).toThrow("runs into the next note");
		expect(() => place("### `const a`\nOne.\n### /a = 1/\nTwo.")).toThrow("two notes on line 10");
		expect(() => place("### `const a`\n")).toThrow("a note without text");
	});

	it("fails when a line of a lines: all region has no note", () => {
		expect(() => place("### `function` to `}`\nThe function.", true)).toThrow("lines 10, 11 have no note");
		expect(place("### `const a`\nThe constants.\n### `function`\nThe function.", true)).toHaveLength(2);
	});

	it("lets a lines: all region leave a line with no letter or digit bare (a doc comment's /**, a closing brace)", () => {
		expect(place("### `const a`\nThe constants.\n### `function` to `return`\nThe sum.", true)).toHaveLength(2);
		expect(() => place("### `const a`\nThe constants.", true)).toThrow("lines 13, 14 have no note");
	});

	it("refuses a heading that is not an anchor, text before the first note, and a region noted twice", () => {
		expect(() => place("### const a\nBare.")).toThrow("is not `text` or /pattern/");
		expect(() => place("Loose text.\n### `const a`\nA.")).toThrow("text before the first ### note");
		const twice = memoryTree({
			"docs/manual/notes/a.md": "## src/x.ts#demo\n### `a`\nA.",
			"docs/manual/notes/b.md": "## src/x.ts#demo\n### `b`\nB.",
		});
		expect(() => readNotes(twice, parse, "docs/manual/notes")).toThrow("has notes in two places");
	});
});

describe("the course", () => {
	const base = {
		"docs/manual/course.md": "# Learn\n\nThe course.\n\n## First\n\nIt starts.\n\n1. [One](lessons/one.md)\n",
		"docs/manual/lessons/one.md": "# One\n\nWhat one says.\n\n## Code\n\n<!-- code: src/x.ts#demo -->\n",
		"src/x.ts": "// learn:start demo\nexport const x = 1;\n// learn:end demo\n",
	};
	const course = (files: Record<string, string>) => buildCourse(memoryTree({ ...base, ...files }), "docs/manual");

	it("reads the modules, the lessons with their summary, and code with its tokens, start line and notes", () => {
		const { course: outline, lessons } = course({
			"docs/manual/notes/x.md": "## src/x.ts#demo\n### `export const x`\nThe constant.",
		});
		expect(outline.modules).toMatchObject([{ id: "first", title: "First", lessons: ["one"] }]);
		expect(lessons).toMatchObject([{ slug: "one", module: "first", title: "One", summary: "What one says." }]);
		expect(lessons[0]?.sections[0]?.blocks[0]).toMatchObject({
			kind: "code",
			source: "src/x.ts#demo",
			start: 2,
			notes: [{ from: 0, to: 1 }],
			lines: [expect.arrayContaining([[TOKEN_KINDS.indexOf("keyword"), "export const "]])],
		});
	});

	it("fails on a lesson that is missing, unlisted, listed twice or named like a page", () => {
		expect(() => course({ "docs/manual/course.md": "## A\n\n1. [Two](lessons/two.md)\n" })).toThrow("no lesson");
		expect(() => course({ "docs/manual/lessons/two.md": "# Two\n\nText.\n" })).toThrow(
			"lists no docs/manual/lessons/two.md",
		);
		expect(() =>
			course({ "docs/manual/course.md": "## A\n\n1. [One](lessons/one.md)\n2. [One](lessons/one.md)\n" }),
		).toThrow("listed twice");
		expect(() =>
			course({
				"docs/manual/course.md": "## A\n\n1. [One](lessons/one.md)\n2. [Ref](lessons/reference.md)\n",
				"docs/manual/lessons/reference.md": "# Ref\n\nText.\n",
			}),
		).toThrow("is a page of the course");
	});

	it("fails on a lesson without a title or a summary, and on notes no lesson shows", () => {
		expect(() => course({ "docs/manual/lessons/one.md": "Text.\n" })).toThrow("not # Title");
		expect(() => course({ "docs/manual/lessons/one.md": "# One\n\n## Section\n\nText.\n" })).toThrow("its summary");
		expect(() => course({ "docs/manual/lessons/one.md": "# One\n\nText.\n\n### Inside\n" })).toThrow(
			'the heading "Inside" comes before the first ## section',
		);
		expect(() => course({ "docs/manual/notes/y.md": "## src/y.ts\n### `y`\nY." })).toThrow("no lesson shows src/y.ts");
	});

	it("names the lesson in a directive's error", () => {
		expect(() => course({ "src/x.ts": "export const x = 1;\n" })).toThrow(
			"docs/manual/lessons/one.md: code: src/x.ts#demo: no learn:start demo",
		);
	});
});

describe("the repository's Learn course", () => {
	const learn = buildLearn();
	const blocks = learn.lessons.flatMap((lesson) => [...lesson.intro, ...lesson.sections.flatMap((s) => s.blocks)]);
	const lesson = (slug: string) => learn.lessons.find((item) => item.slug === slug);

	it("builds every lesson: every code block found its file and marker, and has its tokens", () => {
		expect(learn.lessons.length).toBeGreaterThanOrEqual(10);
		const code = blocks.filter((block) => block.kind === "code");
		expect(code.filter((block) => block.source).length).toBeGreaterThanOrEqual(10);
		for (const block of code) {
			expect(block.code.trim(), block.source).not.toBe("");
			expect(block.lines?.length, block.source).toBe(block.code.split("\n").length);
		}
	});

	it("shows Test CRUD's input schema with a note on every line", () => {
		const schema = blocks.find(
			(block) => block.kind === "code" && block.source === "src/features/test-crud/schema.ts#input",
		);
		expect(schema?.kind === "code" && schema.notes?.length).toBeGreaterThan(3);
	});

	it("has one anchor per heading in each lesson, and a summary for each", () => {
		for (const item of learn.lessons) {
			const ids = item.sections.flatMap((section) => [
				section.id,
				...section.blocks.flatMap((block) => (block.kind === "heading" ? [block.id] : [])),
			]);
			expect(new Set(ids).size, item.slug).toBe(ids.length);
			expect(item.summary, item.slug).not.toBe("");
		}
	});

	it("says what every package is for, and no package that is gone", () => {
		const names = manifestPackages(learnTree()).map((entry) => entry.name);
		expect(names.filter((name) => !PACKAGE_USES[name])).toEqual([]);
		expect(Object.keys(PACKAGE_USES).filter((name) => !names.includes(name))).toEqual([]);
	});

	it("names every script of package.json in its Every script lesson", () => {
		const text = JSON.stringify(lesson("every-script"));
		const manifest = JSON.parse(learnTree().read("package.json")) as { scripts: Record<string, string> };
		const missing = Object.keys(manifest.scripts).filter(
			(name) => !text.includes(`"pnpm ${name}"`) && !text.includes(`"pnpm ${name} `) && !text.includes(`"${name}"`),
		);
		expect(missing).toEqual([]);
	});

	it("lists every rule of the standard and every test file", () => {
		const text = JSON.stringify(learn.lessons);
		for (const rule of RULES) expect(text, rule.id).toContain(`"pnpm standard --list ${rule.id}"`);
		const tests = lesson("every-test-file");
		const rows = [...(tests?.intro ?? []), ...(tests?.sections.flatMap((section) => section.blocks) ?? [])].flatMap(
			(block) => (block.kind === "table" ? block.rows : []),
		);
		// Counted from the tree, not a fixed number: a project stripped of layers (CI's template rows) has fewer.
		const files = learnTree().files.filter((file) => /^(tests|e2e)\/.*\.(test|spec)\.tsx?$/.test(file));
		expect(files.length).toBeGreaterThan(0);
		expect(rows.length).toBe(files.length);
	});

	it("documents every export it lists (the standard's documented-export rule)", () => {
		const entries = learn.areas.flatMap((area) => area.entries);
		expect(entries.length).toBeGreaterThan(500);
		expect(entries.filter((entry) => entry.doc.length === 0).map((entry) => `${entry.file} ${entry.name}`)).toEqual([]);
	});
});

describe("This page (the devtools' panel, decision 0317)", () => {
	const routeTree = [
		"import { Route as rootRouteImport } from './routes/__root'",
		"import { Route as AdminRouteImport } from './routes/_admin'",
		"import { Route as AdminUsersRouteRouteImport } from './routes/_admin/users/route'",
		"import { Route as AdminUsersIndexRouteImport } from './routes/_admin/users/index'",
		"export interface FileRoutesById {",
		"  __root__: typeof rootRouteImport",
		"  '/_admin': typeof AdminRouteWithChildren",
		"  '/_admin/users': typeof AdminUsersRouteRouteWithChildren",
		"  '/_admin/users/': typeof AdminUsersIndexRoute",
		"}",
	].join("\n");
	const tree = memoryTree({
		"src/routeTree.gen.ts": routeTree,
		"src/routes/__root.tsx": "export const Route = createRootRoute({});",
		"src/routes/_admin.tsx": [
			'export const Route = createFileRoute("/_admin")({',
			"\tbeforeLoad: async ({ context }) => {",
			'\t\tif (!context.session) throw redirect({ to: "/login" });',
			"\t\treturn { session: await getAdminAccess() };",
			"\t},",
			"});",
		].join("\n"),
		"src/routes/_admin/users/route.tsx": [
			'export const Route = createFileRoute("/_admin/users")({',
			'\tbeforeLoad: ({ context }) => assertRoutePermission(context.session, "users:read"),',
			"});",
		].join("\n"),
		"src/routes/_admin/users/index.tsx": [
			'import { UsersList } from "@/features/rbac/components/users-list";',
			'import { userList } from "@/features/rbac/search";',
			'export const Route = createFileRoute("/_admin/users/")({',
			"\tloader: async (route) => {",
			'\t\tconst { usersListQueryOptions } = await import("@/features/rbac/queries");',
			"\t\treturn listLoader(route, { query: usersListQueryOptions });",
			"\t},",
			"\thead: () => titleHead(usersQueryOptionsNotRead),",
			"\tcomponent: UsersList,",
			"});",
		].join("\n"),
		"docs/guides/rbac.md": "",
	});

	it("maps the route tree's ids to their files, and reads each file's feature, reads, checks and guide", () => {
		const pages = buildPages(tree);
		expect([...routeFiles(tree)]).toEqual([
			["__root__", "src/routes/__root.tsx"],
			["/_admin", "src/routes/_admin.tsx"],
			["/_admin/users", "src/routes/_admin/users/route.tsx"],
			["/_admin/users/", "src/routes/_admin/users/index.tsx"],
		]);
		expect(pages.find((page) => page.id === "/_admin")).toMatchObject({ guards: ["getAdminAccess"], permissions: [] });
		expect(pages.find((page) => page.id === "/_admin/users")).toMatchObject({
			guards: ["assertRoutePermission"],
			permissions: ["users:read"],
		});
		expect(pages.find((page) => page.id === "/_admin/users/")).toEqual({
			id: "/_admin/users/",
			file: "src/routes/_admin/users/index.tsx",
			features: ["src/features/rbac"],
			queries: ["usersListQueryOptions", "listLoader"],
			guards: [],
			permissions: [],
			guide: "docs/guides/design-system.md",
		});
	});

	it("reads one option of a route, up to the next", () => {
		const source = 'createFileRoute("/x")({\n\tloader: () => a(),\n\thead: () => b(),\n});';
		expect(optionText(source, "loader")).toBe("loader: () => a(),\n");
		expect(optionText(source, "beforeLoad")).toBe("");
	});

	it("covers every route of the repository, each with its file and a guide that exists", () => {
		const tree = learnTree();
		const pages = buildPages(tree);
		// Every route of the route tree, whichever layers a project kept (a stripped one has fewer than 100).
		expect(pages.length).toBe(routeFiles(tree).size);
		expect(pages.length).toBeGreaterThan(50);
		for (const page of pages) {
			expect(existsSync(page.file), page.file).toBe(true);
			expect(existsSync(page.guide), `${page.file}: ${page.guide}`).toBe(true);
		}
		for (const [, guide] of PAGE_GUIDES) expect(existsSync(guide), guide).toBe(true);
		const users = pages.find((page) => page.id === "/_admin/admin/users");
		expect(users).toMatchObject({ permissions: ["users:read"], guide: "docs/guides/rbac.md" });
		const typed: LearnRoutePage[] = pages;
		expect(typed).toBe(pages);
	});
});
