import { describe, expect, it } from "vitest";
import { buildCourse } from "../../scripts/learn/course";
import {
	type Checkout,
	checkStep,
	type Exercise,
	missingLine,
	readCommand,
	squash,
} from "../../scripts/learn/exercise";
import { learnTree, sikaiExercises } from "../../scripts/learn/learn";
import { RULES } from "../../scripts/standard/rules";
import { memoryTree, type Tree } from "../../scripts/standard/tree";

/**
 * Sikai's exercises (scripts/learn/exercise.ts, decision 0453): the generator's command read, the
 * expected files built from the templates and each step's hunks, the ways a step fails the build,
 * how learn:check compares code, and the Build Bookmarks exercise itself: every step's check passes
 * on the files as that step leaves them, fails on the files before it, and still passes at the end.
 */

describe("the generator's command", () => {
	it("gives every spelling of the name, the titles and the flags", () => {
		const { names, flags } = readCommand('pnpm new:feature event-logs --title "Event logs" --title-ne लगहरू --public');
		expect(names).toMatchObject({ name: "event-logs", camel: "eventLogs", Title: "Event logs", TitleNe: "लगहरू" });
		expect(flags).toEqual({ public: true, localized: false });
	});

	it("refuses another command, a module and an unknown option", () => {
		expect(() => readCommand("pnpm db:generate --name x")).toThrow("is not");
		expect(() => readCommand("pnpm new:feature notes --in kharcha")).toThrow('not "--in"');
		expect(() => readCommand("pnpm new:feature Notes")).toThrow("is not");
	});
});

describe("comparing code", () => {
	it("leaves out spacing, line breaks, trailing commas, semicolons and quote marks", () => {
		expect(squash("call(a, b,\n);")).toBe(squash("call(a, b)"));
		expect(squash("x = 'y';")).toBe(squash('x = "y"'));
		expect(squash('"bookmarks": ["read"],')).toBe(squash('bookmarks: ["read"],'));
		const file = "export const a = z.strictObject({\n\ttitle: required(),\n\turl: url(),\n});\n";
		expect(missingLine(file, ["\ttitle: required(),", "\turl:  url()"])).toBeUndefined();
	});

	it("finds the lines in their order, and names the first it can't", () => {
		const file = "one();\ntwo();\nthree();\n";
		expect(missingLine(file, ["one();", "three();"])).toBeUndefined();
		expect(missingLine(file, ["three();", "one();"])).toBe("one();");
		expect(missingLine(file, ["one();", "four();"])).toBe("four();");
	});
});

/** A course of one exercise module: its first lesson runs the generator, the second is `step`. */
const exerciseCourse = (
	step: string,
	first = "```exercise demo\npnpm new:feature demo-items --title Demo --title-ne डेमो\n```",
) =>
	buildCourse(
		memoryTree({
			"docs/course/course.md":
				"# Sikai\n\nThe course.\n\n## Demo\n\nIt builds.\n\n1. [One](lessons/one.md)\n2. [Two](lessons/two.md)\n",
			"docs/course/lessons/one.md": `# One\n\nGenerate it.\n\n## Generate\n\n${first}\n`,
			"docs/course/lessons/two.md": `# Two\n\nChange it.\n\n## Change\n\n${step}\n`,
		}),
		"docs/course",
		{ quizzes: true, exercises: true },
	);

const TABLE = "src/server/db/schema/demo-items.ts";

describe("an exercise's steps", () => {
	it("apply each hunk to the generator's files, and show it with its lines in the changed file", () => {
		const step = `\`\`\`change ${TABLE}\n \t\ttitle: text().notNull(),\n+\t\turl: text().notNull(),\n\`\`\``;
		const { exercises, lessons } = exerciseCourse(step);
		const [exercise] = exercises;
		expect(exercise?.steps.map((each) => [each.n, each.title])).toEqual([
			[1, "One"],
			[2, "Two"],
		]);
		expect(exercise?.trees[1]?.get(TABLE)).toContain("\t\ttitle: text().notNull(),\n\t\turl: text().notNull(),\n");
		expect(exercise?.trees[0]?.get(TABLE)).not.toContain("url");
		const change = lessons[1]?.sections[0]?.blocks[0];
		expect(change).toMatchObject({ kind: "change", file: TABLE, ops: ["keep", "add"], lang: "ts" });
		const first = change?.kind === "change" ? change.numbers[0] : undefined;
		expect(exercise?.trees[1]?.get(TABLE)?.split("\n")[(first ?? 0) - 1]).toBe("\t\ttitle: text().notNull(),");
	});

	it("lists the generator's files and shared entries on the first step's page", () => {
		const blocks = exerciseCourse("```check\npnpm standard\n```").lessons[0]?.sections[0]?.blocks ?? [];
		expect(blocks[0]).toMatchObject({
			kind: "code",
			lang: "sh",
			code: expect.stringContaining("new:feature demo-items"),
		});
		expect(JSON.stringify(blocks)).toContain("src/features/demo-items/schema.ts");
		expect(JSON.stringify(blocks)).toContain("tests/server/functions-guards.test.ts");
	});

	it("fail the build when a hunk drifted, is found twice, or changes nothing", () => {
		expect(() => exerciseCourse(`\`\`\`change ${TABLE}\n \t\tgone: text(),\n+\t\turl: text(),\n\`\`\``)).toThrow(
			"0 times, not once",
		);
		// `});` ends several schemas of schema.ts.
		expect(() => exerciseCourse("```change src/features/demo-items/schema.ts\n });\n+// more\n```")).toThrow(
			/ [2-9] times, not once/,
		);
		expect(() => exerciseCourse(`\`\`\`change ${TABLE}\n \t\ttitle: text().notNull(),\n\`\`\``)).toThrow(
			"changes nothing",
		);
		expect(() => exerciseCourse(`\`\`\`change ${TABLE}\n+\t\turl: text(),\n\`\`\``)).toThrow("no line kept or removed");
		expect(() => exerciseCourse(`\`\`\`change ${TABLE}\n*\t\turl: text(),\n\`\`\``)).toThrow(
			'neither " ", "+" nor "-"',
		);
		expect(() => exerciseCourse("```change src/nowhere.ts\n x\n+y\n```")).toThrow("neither a file the generator makes");
	});

	it("fail the build on a step with nothing to check, a migration db:lint refuses, and a message out of shape", () => {
		expect(() => exerciseCourse("Nothing to do.")).toThrow("step 2 (two) has nothing to check");
		expect(() =>
			exerciseCourse('```migration core_demo_url\nALTER TABLE "demo_items" ADD COLUMN "url" text NOT NULL;\n```'),
		).toThrow("adding-required-field");
		expect(() => exerciseCourse("```messages\ndemo_url Address\n```")).toThrow('is not "key: English | Nepali"');
	});

	it("are Sikai's only, and start with the generator's command", () => {
		const outside = () =>
			buildCourse(
				memoryTree({
					"docs/course/course.md": "# Sikai\n\nThe course.\n\n## Demo\n\nIt builds.\n\n1. [One](lessons/one.md)\n",
					"docs/course/lessons/one.md": "# One\n\nText.\n\n## Change\n\n```check\npnpm standard\n```\n",
				}),
				"docs/course",
				{ quizzes: true, exercises: true },
			);
		expect(outside).toThrow("outside an exercise");
		expect(() => exerciseCourse("```check\npnpm standard\n```", "```exercise demo\npnpm db:migrate\n```")).toThrow(
			"is not",
		);
		const inDocs = () =>
			buildCourse(
				memoryTree({
					"docs/manual/course.md": "# Docs\n\nThe docs.\n\n## Demo\n\nIt reads.\n\n1. [One](lessons/one.md)\n",
					"docs/manual/lessons/one.md": "# One\n\nText.\n\n## Change\n\n```check\npnpm standard\n```\n",
				}),
				"docs/manual",
			);
		expect(inDocs).toThrow("which only a lesson of Sikai may have");
	});
});

/** A checkout with the expected files of steps 1 to `n`, their messages and their migrations, recorded as shipped. */
function checkoutAt(exercise: Exercise, n: number): Checkout {
	const files = new Map(n > 0 ? exercise.trees[n - 1] : []);
	const steps = exercise.steps.slice(0, n);
	const messages = steps.flatMap((step) => step.messages);
	files.set("messages/en.json", JSON.stringify(Object.fromEntries(messages.map((row) => [row.key, row.en]))));
	files.set("messages/ne.json", JSON.stringify(Object.fromEntries(messages.map((row) => [row.key, row.ne]))));
	const migrations = steps.flatMap((step) => step.migrations);
	const names = migrations.map((migration, index) => `${String(900 + index).padStart(4, "0")}_${migration.name}.sql`);
	migrations.forEach((migration, index) => {
		files.set(`drizzle/${names[index]}`, migration.sql || 'CREATE TABLE "x" ("id" uuid);');
	});
	files.set("drizzle/shipped.json", JSON.stringify(Object.fromEntries(names.map((name) => [name, "hash"]))));
	return { read: (file) => files.get(file), migrations: () => names };
}

describe("Build Bookmarks", () => {
	const exercises = sikaiExercises();
	const bookmarks = exercises.find((each) => each.id === "bookmarks") as Exercise;
	const last = bookmarks.steps.length;

	it("is an exercise of Sikai, its first step the generator's", () => {
		expect(bookmarks.command).toMatch(/^pnpm new:feature bookmarks /);
		expect(bookmarks.steps[0]?.generated.length).toBeGreaterThan(20);
		expect(bookmarks.steps.at(-1)?.commands).toContain("pnpm typecheck");
	});

	it.each(Array.from({ length: last }, (_, index) => index + 1))(
		"step %i passes on its files, fails on the files before it, and passes at the end",
		(n) => {
			const step = bookmarks.steps[n - 1];
			if (!step) throw new Error(`no step ${n}`);
			expect(checkStep(step, checkoutAt(bookmarks, n))).toEqual([]);
			expect(checkStep(step, checkoutAt(bookmarks, n - 1))).not.toEqual([]);
			expect(checkStep(step, checkoutAt(bookmarks, last))).toEqual([]);
		},
	);

	it("says in each step's lesson how to check it", () => {
		const { lessons } = buildCourse(learnTree(), "docs/course", { quizzes: true, exercises: true });
		for (const step of bookmarks.steps) {
			const text = JSON.stringify(lessons.find((lesson) => lesson.slug === step.lesson));
			expect(text, step.lesson).toContain(`pnpm learn:check bookmarks ${step.n}`);
		}
	});

	it("ends in a feature that follows the standard", () => {
		const final = bookmarks.trees[last - 1] ?? new Map<string, string>();
		const own = [...final].filter(([file]) => !bookmarks.shared.has(file));
		const tree = memoryTree(Object.fromEntries(own));
		const found = RULES.flatMap((rule) =>
			rule.check(tree).map((deviation) => `${rule.id}: ${deviation.key}: ${deviation.message}`),
		);
		expect(found).toEqual([]);
	});

	it("reads none of the learner's files: their changes leave the expected files as they are", () => {
		const disk = learnTree();
		const changed: Tree = {
			files: disk.files,
			read: (file) =>
				file === "tests/server/functions-guards.test.ts" || file === "src/features/rbac/lib/permissions.ts"
					? `${disk.read(file)}\n// "bookmarks.ts": [\n// ["getBookmarks", "bookmarks:read"],\n`
					: disk.read(file),
		};
		const again = buildCourse(changed, "docs/course", { quizzes: true, exercises: true }).exercises.find(
			(each) => each.id === "bookmarks",
		);
		expect(again?.trees).toEqual(bookmarks.trees);
	});
});
