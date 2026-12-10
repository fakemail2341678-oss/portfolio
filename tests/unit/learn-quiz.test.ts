import { describe, expect, it } from "vitest";
import { buildCourse } from "../../scripts/learn/course";
import { buildSikai } from "../../scripts/learn/learn";
import { memoryTree } from "../../scripts/standard/tree";

/**
 * Quizzes in Sikai's lessons (scripts/learn/quiz.ts, decision 0452): what the page gets (never the
 * answer), the key only the server reads, and every way a quiz fails the build: out of shape, two
 * with one id, and an answer whose line drifted, as a note's does.
 */

const CODE = [
	"// learn:start demo",
	"export const demo = createServerFn()",
	"\t.middleware([requireUser])",
	"\t.handler(() => run());",
	"",
	"});",
	"// learn:end demo",
].join("\n");

const lesson = (quiz: string, intro = "What one says.") =>
	`# One\n\n${intro}\n\n## Section\n\nText.\n\n\`\`\`quiz ${quiz}\n\`\`\`\n`;

const CHOICE = "guard\nWhich refuses first?\n- [ ] `withServices`\n- [x] `requireUser`\n\nThe guard refuses first.";
const LINE = "where\nClick the line that refuses.\n<!-- code: src/x.ts#demo -->\nanswer: `requireUser`\n\nThe guard.";

const build = (quiz: string, files: Record<string, string> = {}, quizzes = true) =>
	buildCourse(
		memoryTree({
			"docs/course/course.md": "# Sikai\n\nThe course.\n\n## First\n\nIt starts.\n\n1. [One](lessons/one.md)\n",
			"docs/course/lessons/one.md": lesson(quiz),
			"src/x.ts": CODE,
			...files,
		}),
		"docs/course",
		{ quizzes },
	);

const blocksOf = (course: ReturnType<typeof build>) => course.lessons[0]?.sections[0]?.blocks ?? [];

describe("a choice quiz", () => {
	it("gives the page the question and the choices, and the server its key", () => {
		const course = build(CHOICE);
		const quiz = blocksOf(course)[1];
		expect(quiz).toEqual({
			kind: "quiz",
			id: "guard",
			ask: "choice",
			question: [{ kind: "text", text: "Which refuses first?" }],
			choices: [[{ kind: "code", text: "withServices" }], [{ kind: "code", text: "requireUser" }]],
		});
		expect(course.quizzes).toEqual([
			{
				lesson: "one",
				id: "guard",
				version: expect.stringMatching(/^[0-9a-f]{16}$/),
				answer: 1,
				valid: [0, 1],
				why: [{ kind: "paragraph", text: [{ kind: "text", text: "The guard refuses first." }] }],
			},
		]);
		expect(JSON.stringify(course.lessons)).not.toContain("refuses first.");
	});

	it("keeps its version through a new explanation, and changes it with the answer", () => {
		const version = (quiz: string) => build(quiz).quizzes[0]?.version;
		expect(version(CHOICE.replace("The guard refuses first.", "Reworded."))).toBe(version(CHOICE));
		expect(version(CHOICE.replace("- [ ] `withServices`\n- [x]", "- [x] `withServices`\n- [ ]"))).not.toBe(
			version(CHOICE),
		);
	});
});

describe("a line quiz", () => {
	it("shows the code with its tokens and no notes, the lines with a letter or digit to pick", () => {
		const shownToo = `# One\n\nWhat one says.\n\n## Section\n\n<!-- code: src/x.ts#demo -->\n\n\`\`\`quiz ${LINE}\n\`\`\`\n`;
		const course = build(LINE, {
			"docs/course/lessons/one.md": shownToo,
			"docs/course/notes/x.md": "## src/x.ts#demo\n### `demo`\nThe demo.",
		});
		expect(blocksOf(course)[0]).toMatchObject({ kind: "code", notes: [{ from: 0 }] });
		expect(blocksOf(course)[1]).toMatchObject({
			kind: "quiz",
			ask: "line",
			code: { kind: "code", source: "src/x.ts#demo", start: 2, lines: expect.any(Array) },
			pick: [0, 1, 2],
		});
		expect(blocksOf(course)[1]).not.toHaveProperty("code.notes");
		expect(course.quizzes[0]).toMatchObject({ id: "where", answer: 1, valid: [0, 1, 2] });
	}, 10_000);

	it("doesn't count as showing its region's notes", () => {
		expect(() => build(LINE, { "docs/course/notes/x.md": "## src/x.ts#demo\n### `demo`\nThe demo." })).toThrow(
			"no lesson shows src/x.ts#demo",
		);
	});

	it("fails when its answer drifted: no line, several lines, or a line with nothing to pick", () => {
		expect(() => build(LINE.replace("`requireUser`", "`requireAdmin`"))).toThrow(
			"quiz where: `requireAdmin` matches no line of src/x.ts#demo",
		);
		expect(() => build(LINE.replace("`requireUser`", "/^\\s+\\./"))).toThrow("matches lines 3, 4");
		expect(() => build(LINE.replace("`requireUser`", "`});`"))).toThrow("which has no letter or digit");
		expect(() => build(LINE.replace("`requireUser`", "requireUser"))).toThrow("is not `text` or /pattern/");
		expect(() => build(LINE.replace("\nanswer: `requireUser`", ""))).toThrow('no "answer:" line');
		expect(() => build(LINE.replace("#demo", "#gone"))).toThrow("no learn:start gone");
	});
});

describe("a quiz out of shape", () => {
	it("fails on its id: missing, not a slug, or two in a lesson", () => {
		expect(() => build(CHOICE.replace("guard\n", "\n"))).toThrow("a quiz needs an id");
		expect(() => build(CHOICE.replace("guard\n", "Guard One\n"))).toThrow("a quiz needs an id");
		const twice = `${lesson(CHOICE).trimEnd()}\n\n\`\`\`quiz ${CHOICE}\n\`\`\`\n`;
		expect(() => build(CHOICE, { "docs/course/lessons/one.md": twice })).toThrow("two quizzes named guard");
	});

	it("fails on its parts: the question, the choices, the explanation", () => {
		expect(() => build("bare\n- [ ] a\n- [x] b\n\nWhy.")).toThrow("quiz bare: no question");
		expect(() => build("gap\nOne.\n\nTwo.\n- [ ] a\n- [x] b\n\nWhy.")).toThrow("a blank line in the question");
		expect(() => build("one\nQ?\n- [x] a\n\nWhy.")).toThrow("two choices or more");
		expect(() => build("none\nQ?\n- [ ] a\n- [ ] b\n\nWhy.")).toThrow("0 choices marked - [x]");
		expect(() => build("both\nQ?\n- [x] a\n- [x] b\n\nWhy.")).toThrow("2 choices marked - [x]");
		expect(() => build("mixed\nQ?\n- [ ] a\n- [x] b\n<!-- code: src/x.ts#demo -->\n\nWhy.")).toThrow(
			"choices and code",
		);
		expect(() => build("odd\nQ?\n- [ ] a\n- [x] b\nanswer: `a`\n\nWhy.")).toThrow('"answer:" is for code');
		expect(() => build("stray\nQ?\n- [ ] a\n* b\n\nWhy.")).toThrow('"* b" is not a choice');
		expect(() => build("mute\nQ?\n- [ ] a\n- [x] b")).toThrow("no explanation");
		expect(() => build("titled\nQ?\n- [ ] a\n- [x] b\n\n### Why\nBecause.")).toThrow("a heading in the explanation");
	});

	it("fails before the first section, in a course without quizzes, and in a notes file", () => {
		const early =
			"# One\n\nWhat one says.\n\n```quiz early\nQ?\n- [ ] a\n- [x] b\n\nWhy.\n```\n\n## Section\n\nText.\n";
		expect(() => build(CHOICE, { "docs/course/lessons/one.md": early })).toThrow(
			"quiz early comes before the first ## section",
		);
		expect(() => build(CHOICE, {}, false)).toThrow("which only a lesson of Sikai may have");
		const inNotes = { "docs/course/notes/x.md": `## src/x.ts#demo\n### \`demo\`\n\`\`\`quiz ${CHOICE}\n\`\`\`` };
		expect(() => build(CHOICE, inNotes)).toThrow("which only a lesson of Sikai may have");
	});
});

describe("Sikai's course", () => {
	it("has a key for every quiz its lessons show, and none for a quiz that isn't there", () => {
		const sikai = buildSikai();
		const shown = sikai.lessons.flatMap((each) =>
			each.sections.flatMap((section) =>
				section.blocks.flatMap((block) => (block.kind === "quiz" ? [`${each.slug}#${block.id}`] : [])),
			),
		);
		expect(shown.length).toBeGreaterThan(0);
		expect(sikai.quizzes.map((key) => `${key.lesson}#${key.id}`).sort()).toEqual([...shown].sort());
		for (const key of sikai.quizzes) expect(key.valid).toContain(key.answer);
	}, 30_000);
});
