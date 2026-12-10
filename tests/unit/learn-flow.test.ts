import { describe, expect, it } from "vitest";
import { buildCourse } from "../../scripts/learn/course";
import { buildSikai } from "../../scripts/learn/learn";
import { memoryTree } from "../../scripts/standard/tree";

/**
 * Flows and glossaries in Sikai's lessons (scripts/learn/flow.ts, decision 0467): what the page gets,
 * and every way one fails the build: out of shape, a step's file gone, a lane unknown or unused, a
 * glossary's lesson that is not one, and either block outside a section or outside Sikai.
 */

const OUTLINE =
	"# Sikai\n\nThe course.\n\n## First\n\nIt starts.\n\n1. [One](lessons/one.md)\n2. [Two](lessons/two.md)\n";

const fence = (kind: string, body: string) => `\`\`\`${kind}\n${body}\n\`\`\`\n`;

const FLOW = [
	"page",
	"A page load.",
	"lanes: Server | Database",
	"Server | src/a.ts | The request enters `here`.",
	"Database | src/b.ts | The rows are read.",
	"Server | src/a.ts | The page renders.",
].join("\n");

const build = (one: string, { sikai = true, dir = "docs/course" } = {}) =>
	buildCourse(
		memoryTree({
			[`${dir}/course.md`]: OUTLINE,
			[`${dir}/lessons/one.md`]: `# One\n\nWhat one says.\n\n## Section\n\nText.\n\n${one}`,
			[`${dir}/lessons/two.md`]: "# The second\n\nWhat two says.\n\n## Section\n\nText.\n",
			"src/a.ts": "export const a = 1;\n",
			"src/b.ts": "export const b = 2;\n",
		}),
		dir,
		{ sikai },
	);

const flowOf = (body: string) => {
	const [info = "", ...rest] = body.split("\n");
	return build(fence(`flow ${info}`, rest.join("\n")));
};

const blockOf = (course: ReturnType<typeof build>) => course.lessons[0]?.sections[0]?.blocks[1];

describe("a flow", () => {
	it("gives the page its caption, lanes and steps, each step's lane as an index", () => {
		expect(blockOf(flowOf(FLOW))).toEqual({
			kind: "flow",
			id: "page",
			caption: [{ kind: "text", text: "A page load." }],
			lanes: ["Server", "Database"],
			steps: [
				{
					lane: 0,
					file: "src/a.ts",
					text: [
						{ kind: "text", text: "The request enters " },
						{ kind: "code", text: "here" },
						{ kind: "text", text: "." },
					],
				},
				{ lane: 1, file: "src/b.ts", text: [{ kind: "text", text: "The rows are read." }] },
				{ lane: 0, file: "src/a.ts", text: [{ kind: "text", text: "The page renders." }] },
			],
		});
	});

	it("fails when a step's file is not there, or its lane is not the flow's", () => {
		expect(() => flowOf(FLOW.replace("src/b.ts", "src/gone.ts"))).toThrow("flow page: no file src/gone.ts");
		expect(() => flowOf(FLOW.replace("Database | src/b.ts", "Browser | src/b.ts"))).toThrow(
			'"Browser" is not one of its lanes',
		);
	});

	it("fails out of shape", () => {
		expect(() => flowOf(FLOW.replace("page", "Page Load"))).toThrow("a flow needs an id");
		expect(() => flowOf(FLOW.replace("lanes: ", "lanes "))).toThrow('the second line is "lanes: A | B"');
		expect(() => flowOf(FLOW.replace("A page load.\n", ""))).toThrow("the first line is its caption");
		expect(() => flowOf(FLOW.replace("Server | Database", "Server | Server"))).toThrow("each once");
		expect(() => flowOf(FLOW.replace("Server | Database", "A | B | C | D | Server | Database"))).toThrow(
			"6 lanes, at most 4",
		);
		expect(() => flowOf(FLOW.replace("Server | Database", "Server | Database | Browser"))).toThrow(
			"no step on Browser",
		);
		expect(() => flowOf(FLOW.split("\n").slice(0, 4).join("\n"))).toThrow("two steps or more");
		expect(() => flowOf(FLOW.replace("| The rows are read.", ""))).toThrow('is not "Lane | file | what it does"');
	});

	it("fails with two of one name in a lesson", () => {
		const [info = "", ...rest] = FLOW.split("\n");
		const twice = fence(`flow ${info}`, rest.join("\n")).repeat(2);
		expect(() => build(twice)).toThrow("two flows are named page");
	});
});

describe("a glossary", () => {
	const GLOSSARY = "`loader` | two | What runs first.\nservice | one | Where the rules are.";

	it("gives each term its lesson's title", () => {
		expect(blockOf(build(fence("glossary", GLOSSARY)))).toEqual({
			kind: "glossary",
			entries: [
				{
					term: [{ kind: "code", text: "loader" }],
					text: [{ kind: "text", text: "What runs first." }],
					lesson: "two",
					title: "The second",
				},
				{
					term: [{ kind: "text", text: "service" }],
					text: [{ kind: "text", text: "Where the rules are." }],
					lesson: "one",
					title: "One",
				},
			],
		});
	});

	it("fails on a lesson that is not one, a term listed twice, or a line out of shape", () => {
		expect(() => build(fence("glossary", GLOSSARY.replace("| two |", "| three |")))).toThrow(
			"the glossary names three, which is not a lesson",
		);
		expect(() => build(fence("glossary", `${GLOSSARY}\nservice | two | Again.`))).toThrow("service is listed twice");
		expect(() => build(fence("glossary", "loader | two"))).toThrow('is not "term | lesson-slug | what it means"');
		expect(() => build(fence("glossary words", GLOSSARY))).toThrow("a glossary takes no name");
	});
});

describe("both", () => {
	it("are Sikai's only, and belong to a section", () => {
		const flow = fence(`flow ${FLOW.split("\n")[0]}`, FLOW.split("\n").slice(1).join("\n"));
		expect(() => build(flow, { sikai: false })).toThrow("only a lesson of Sikai may have");
		expect(() => build(fence("glossary", "a | one | B."), { dir: "docs/manual", sikai: false })).toThrow(
			"only a lesson of Sikai may have",
		);
		const early = (block: string) =>
			buildCourse(
				memoryTree({
					"docs/course/course.md": OUTLINE,
					"docs/course/lessons/one.md": `# One\n\nWhat one says.\n\n${block}\n## Section\n\nText.\n`,
					"docs/course/lessons/two.md": "# Two\n\nWhat two says.\n",
					"src/a.ts": "",
					"src/b.ts": "",
				}),
				"docs/course",
				{ sikai: true },
			);
		expect(() => early(flow)).toThrow("a flow comes before the first ## section");
		expect(() => early(fence("glossary", "a | two | B."))).toThrow("a glossary comes before the first ## section");
	});

	it("are in the real course: a flow in each lesson of a request, end to end, and the glossary", () => {
		const { lessons } = buildSikai();
		const kinds = (slug: string) =>
			lessons.find((lesson) => lesson.slug === slug)?.sections.flatMap((section) => section.blocks.map((b) => b.kind));
		expect(kinds("a-page-end-to-end")).toContain("flow");
		expect(kinds("a-save-end-to-end")).toContain("flow");
		expect(kinds("words-this-course-uses")).toContain("glossary");
	}, 30_000);
});
