/**
 * The Learn page's list of every test file (`<!-- table: tests -->` in `docs/manual/course.md`): one table
 * per suite, each file with what it tests, read from the comment at its top (or, without one, its
 * first `describe`). Built from the files, so a new test shows up by being written.
 */
import type { Tree } from "../standard/tree.ts";
import { type Block, type Inline, parseInline, slugify } from "./markdown.ts";

/** The suites, in the page's order: where their files are, how they run, and what they are for. */
export const TEST_SUITES: ReadonlyArray<{ folder: string; title: string; command: string }> = [
	{ folder: "tests/unit/standard", title: "The standard's rules and the generator", command: "pnpm test" },
	{ folder: "tests/unit", title: "Unit: pure logic, no database (Vitest project `unit`)", command: "pnpm test" },
	{
		folder: "tests/server",
		title: "Server: services and SQL on PGlite (Vitest project `server`)",
		command: "pnpm test",
	},
	{ folder: "tests/components", title: "Components: jsdom (Vitest project `components`)", command: "pnpm test" },
	{
		folder: "tests/api",
		title: "API: every server function and route over HTTP, against the harness (Vitest project `api`, G33)",
		command: "pnpm test:api",
	},
	{ folder: "e2e/flows", title: "End to end: the flows on a production build (Playwright)", command: "pnpm test:e2e" },
	{
		folder: "e2e",
		title: "The browser review, visual snapshots and screenshots (Playwright)",
		command: "pnpm test:e2e",
	},
];

const TEST_FILE = /\.(test|spec)\.tsx?$/;
const LONGEST = 280;

/** The first paragraph of the first comment before the file's first test, or its first describe's title. */
export function testPurpose(source: string): string {
	const lines = source.replace(/\r\n/g, "\n").split("\n");
	const first = lines.findIndex((line) => /^(describe|it|test)(\.\w+)?\(/.test(line));
	const head = (first < 0 ? lines : lines.slice(0, first)).join("\n");
	const block = /^\/\*\*?([\s\S]*?)\*\//m.exec(head)?.[1];
	const comment =
		block?.replace(/^\s*\* ?/gm, "") ??
		(/^(\/\/ (?!@vitest|biome-ignore).*\n?)+/m.exec(head)?.[0] ?? "").replace(/^\/\/ ?/gm, "");
	const paragraph =
		comment
			.trim()
			.split(/\n\s*\n/)[0]
			?.replace(/\s+/g, " ")
			.trim() ?? "";
	const text = paragraph || (/^describe\(\s*["'`](.+?)["'`]/m.exec(source)?.[1] ?? "");
	return text.length > LONGEST ? `${text.slice(0, LONGEST - 1).trimEnd()}…` : text;
}

/** The suite a test file belongs to: the deepest folder of `TEST_SUITES` that holds it. */
function suiteOf(file: string): string | undefined {
	return TEST_SUITES.map((suite) => suite.folder).find((folder) => file.startsWith(`${folder}/`));
}

/** One section (its `##` heading) and one table per suite, for a lesson's `<!-- table: tests -->`. */
export function testsTables(tree: Tree): Block[] {
	const files = tree.files.filter((file) => TEST_FILE.test(file) && suiteOf(file));
	return TEST_SUITES.flatMap((suite): Block[] => {
		const own = files.filter((file) => suiteOf(file) === suite.folder);
		if (own.length === 0) return [];
		const title = `${suite.folder}: ${own.length} files`;
		const rows = own.map((file): Inline[][] => [
			[{ kind: "code", text: file.slice(suite.folder.length + 1) }],
			parseInline(testPurpose(tree.read(file)) || "(no comment at the top yet)"),
		]);
		return [
			// A section per suite, anchored by its folder: the count in its title changes with every test file.
			{ kind: "heading", level: 2, id: slugify(suite.folder), text: title },
			{ kind: "paragraph", text: parseInline(`${suite.title}. Run with \`${suite.command}\`.`) },
			{ kind: "table", head: [parseInline("File"), parseInline("What it tests")], rows },
		];
	});
}
