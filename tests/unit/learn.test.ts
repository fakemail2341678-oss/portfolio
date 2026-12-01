import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LearnRoutePage } from "@/features/learn/schema";
import { AREA_GUIDES, guideOf, inReference } from "../../scripts/learn/areas";
import { buildLearn, learnTree } from "../../scripts/learn/learn";
import { parseInline, parseMarkdown } from "../../scripts/learn/markdown";
import { buildPages, optionText, PAGE_GUIDES, routeFiles } from "../../scripts/learn/pages";
import { excerpt } from "../../scripts/learn/path";
import { buildReference, entryId, importPath } from "../../scripts/learn/reference";
import { memoryTree } from "../../scripts/standard/tree";

/**
 * The Learn page's generator (scripts/learn, decision 0316): the Markdown it reads, the code it
 * takes from markers, the reference it builds from the shared folders' exports, and the routes the
 * devtools' "This page" shows (decision 0317).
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

describe("the repository's Learn page", () => {
	const learn = buildLearn();

	it("builds the path: every code block found its file and marker", () => {
		expect(learn.sections.length).toBeGreaterThanOrEqual(10);
		const code = learn.sections.flatMap((section) => section.blocks).filter((block) => block.kind === "code");
		expect(code.filter((block) => block.source).length).toBeGreaterThanOrEqual(10);
		for (const block of code) expect(block.code.trim(), block.source).not.toBe("");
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
