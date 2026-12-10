/**
 * Sikai's exercises (decision 0453): a module whose lessons build a feature in the learner's own
 * checkout, one step a lesson, each step checked by `pnpm learn:check <exercise> [<step>]`
 * (scripts/learn-check.ts). The module's first lesson starts it with the generator's command:
 *
 *     ```exercise bookmarks
 *     pnpm new:feature bookmarks --title Bookmarks --title-ne बुकमार्कहरू
 *     ```
 *
 * Every later lesson of the module is a step, written as what it changes:
 *
 *     ```change src/server/db/schema/bookmarks.ts      a hunk: " " kept, "+" added, "-" removed
 *      		summary: text().notNull().default(""),
 *     +		url: text().notNull().unique(),
 *     ```
 *     ```messages                                      keys both message files get
 *     bookmarks_url_taken: This address is already bookmarked. | यो ठेगाना पहिले नै बुकमार्क गरिएको छ।
 *     ```
 *     ```migration core_bookmarks_url                  what `pnpm db:generate --name core_bookmarks_url` writes
 *     ```check                                         commands learn:check runs, each to pass
 *
 * The expected files are generated, never committed: the generator's templates rendered in memory
 * with the command's names, then each step's hunks applied in order. A hunk whose lines are not in
 * the file exactly once (a template changed under it) fails the build, as a drifted note does.
 * A shared list is only the generator's entries for it (`featureSharedEdits`), never the learner's
 * file, so the course builds the same while they work.
 *
 * learn:check compares the learner's files with the expected lines as code: spacing, line breaks,
 * trailing commas, semicolons, quote marks and comment lines don't count, and imports count by the
 * names they bring in, wherever they sit.
 */
import ts from "typescript";
import {
	type FeatureFlags,
	type FeatureNames,
	featureMessages,
	featureNames,
	featureSharedEdits,
	renderTemplates,
} from "../lib/feature-templates.ts";
import { lintMigration } from "../lib/migrations.ts";
import type { Block, ChangeBlock, Fenced, Inline } from "./markdown.ts";

/** The core feature's templates, which an exercise's first step renders. */
export const FEATURE_TEMPLATES = "scripts/templates/feature";

/** What a step's hunk expects of one file: the lines to find (kept and added, outside imports), as written. */
export type ExpectedLines = { file: string; lines: string[] };

/** An import a step adds: `name` from `module` (`*` a namespace, `default`, or empty for a bare import). */
export type ExpectedImport = { file: string; module: string; name: string };

/** One step of an exercise: its lesson and what learn:check expects once it is done. */
export type ExerciseStep = {
	n: number;
	lesson: string;
	title: string;
	/** The first step: the files the generator makes (each must be there). */
	generated: string[];
	lines: ExpectedLines[];
	imports: ExpectedImport[];
	messages: Array<{ key: string; en: string; ne: string }>;
	/**
	 * Migrations by name (`core_bookmarks_url`): the SQL as the lesson shows it (none for the
	 * generator's, which only has to be there), and the lines learn:check finds in it, comments left out.
	 */
	migrations: Array<{ name: string; sql: string; lines: string[] }>;
	commands: string[];
};

/** An exercise: its id, the generator's command, and its steps with the files as each leaves them. */
export type Exercise = {
	id: string;
	module: string;
	command: string;
	names: FeatureNames;
	flags: FeatureFlags;
	steps: ExerciseStep[];
	/** The expected files after each step (index 0 is step 1): the generator's, then each step's changes. */
	trees: Array<ReadonlyMap<string, string>>;
	/** The shared lists' paths: their expected content is only the generator's entries. */
	shared: ReadonlySet<string>;
};

const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** The words of a command line, a quoted word kept whole. */
const words = (line: string) => [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2] ?? "");

/** The generator's command read: `pnpm new:feature <name> [--title …] [--title-ne …] [--public] [--localized]`. */
export function readCommand(line: string): { names: FeatureNames; flags: FeatureFlags } {
	const [pnpm, script, name, ...rest] = words(line.trim());
	if (pnpm !== "pnpm" || script !== "new:feature" || !name || !ID.test(name))
		throw new Error(`"${line}" is not "pnpm new:feature <name> …"`);
	const options: Record<string, string> = {};
	const flags: FeatureFlags = { public: false, localized: false };
	for (let index = 0; index < rest.length; index++) {
		const word = rest[index] ?? "";
		if (word === "--public" || word === "--localized") flags[word === "--public" ? "public" : "localized"] = true;
		else if ((word === "--title" || word === "--title-ne") && rest[index + 1]) options[word] = rest[++index] ?? "";
		else throw new Error(`"${line}": an exercise takes --title, --title-ne, --public and --localized, not "${word}"`);
	}
	return { names: featureNames(name, options["--title"], options["--title-ne"]), flags };
}

/** The line ranges (from 1) of a file's imports, and what they bring in (`module|name`). */
function importsOf(file: string, text: string): { names: Set<string>; ranges: Array<[number, number]> } {
	const names = new Set<string>();
	const ranges: Array<[number, number]> = [];
	if (!/\.(tsx?|mts)$/.test(file)) return { names, ranges };
	const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
	const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind);
	const lineOf = (position: number) => source.getLineAndCharacterOfPosition(position).line + 1;
	for (const statement of source.statements) {
		if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
		const module = statement.moduleSpecifier.text;
		ranges.push([lineOf(statement.getStart(source)), lineOf(statement.getEnd())]);
		const clause = statement.importClause;
		if (!clause) names.add(`${module}|`);
		if (clause?.name) names.add(`${module}|default`);
		const bindings = clause?.namedBindings;
		if (bindings && ts.isNamespaceImport(bindings)) names.add(`${module}|*`);
		if (bindings && ts.isNamedImports(bindings))
			for (const element of bindings.elements) names.add(`${module}|${(element.propertyName ?? element.name).text}`);
	}
	return { names, ranges };
}

/** Whether a line is only a comment (its words are the learner's own): `//`, `/*`, `*`, `--` or `{/*`. */
const isComment = (line: string) => /^\s*(\/\/|\/\*|\*|--|\{\/\*)/.test(line);

/**
 * Code without what formatting changes: spacing, line breaks, trailing commas, semicolons, quote
 * marks, and the quotes round a key that needs none (Biome writes `"bookmarks": [` as `bookmarks: [`).
 */
export const squash = (code: string) =>
	code
		.replace(/'/g, '"')
		.replace(/[\s;]+/g, "")
		.replace(/,(?=[)\]}])/g, "")
		.replace(/"([A-Za-z_$][\w$]*)":/g, "$1:");

/** The first of `lines` not found in `text` after the one before it (as code, `squash`), or undefined. */
export function missingLine(text: string, lines: ReadonlyArray<string>): string | undefined {
	const haystack = squash(text);
	let from = 0;
	for (const line of lines) {
		// A line's own trailing comma may stand before a closer in the file, where `squash` drops it.
		const needle = squash(line).replace(/,$/, "");
		if (needle === "") continue;
		const at = haystack.indexOf(needle, from);
		if (at === -1) return line;
		from = at + needle.length;
	}
	return undefined;
}

/** The lines learn:check compares: the code's, without blank lines and comments. */
const codeLines = (lines: ReadonlyArray<string>) => lines.filter((line) => line.trim() !== "" && !isComment(line));

/** A shared list's expected content: the generator's entries for it, each above its slot's line. */
function sharedSnippets(names: FeatureNames, flags: FeatureFlags): Map<string, string> {
	const parts = new Map<string, string[]>();
	for (const edit of featureSharedEdits(names, flags)) {
		const text = "import" in edit ? edit.import : [...edit.lines, `// @new-feature:${edit.slot}`].join("\n");
		parts.set(edit.file, [...(parts.get(edit.file) ?? []), text]);
	}
	return new Map([...parts].map(([file, texts]) => [file, `${texts.join("\n\n")}\n`]));
}

const LANG_OF: Record<string, string> = { ts: "ts", mts: "ts", tsx: "tsx", sql: "sql", json: "json" };
const langOf = (file: string) => LANG_OF[file.slice(file.lastIndexOf(".") + 1)] ?? "text";

type HunkLine = { op: "keep" | "add" | "remove"; text: string };

/** A ```change block's lines: " " (or nothing, a blank line) kept, "+" added, "-" removed. */
function readHunk(body: ReadonlyArray<string>, where: string): HunkLine[] {
	return body.map((line): HunkLine => {
		if (line === "") return { op: "keep", text: "" };
		const op = { " ": "keep", "+": "add", "-": "remove" }[line[0] ?? ""] as HunkLine["op"] | undefined;
		if (!op) throw new Error(`${where}: "${line}" starts with neither " ", "+" nor "-"`);
		return { op, text: line.slice(1) };
	});
}

/** Where `before` starts in `text` at a line's start and ends at a line's end: every place. */
function placesOf(text: string, before: string): number[] {
	const places: number[] = [];
	for (let at = text.indexOf(before); at !== -1; at = text.indexOf(before, at + 1)) {
		const end = at + before.length;
		if ((at === 0 || text[at - 1] === "\n") && (end === text.length || text[end] === "\n")) places.push(at);
	}
	return places;
}

const plainText = (text: string): Inline[] => [{ kind: "text", text }];
const codeRun = (text: string): Inline[] => [{ kind: "code", text }];

type Current = { exercise: Exercise; files: Map<string, string>; step: ExerciseStep | undefined };

/**
 * The exercises of one course, read as its lessons are: `lesson` before each lesson gives the
 * handler of its fenced blocks, and `finish` the exercises once every lesson is read. An exercise
 * starts at a lesson with ```exercise and ends with its module; each lesson in between is a step.
 */
export function exerciser() {
	const exercises: Exercise[] = [];
	let current: Current | undefined;

	const startStep = (state: Current, lesson: string): ExerciseStep => {
		const step: ExerciseStep = {
			n: state.exercise.steps.length + 1,
			lesson,
			title: lesson,
			generated: [],
			lines: [],
			imports: [],
			messages: [],
			migrations: [],
			commands: [],
		};
		state.exercise.steps.push(step);
		state.step = step;
		return step;
	};

	/** Applies one hunk to the expected files: its block for the page, its lines for learn:check. */
	const change = (state: Current, step: ExerciseStep, file: string, body: string[], where: string): ChangeBlock => {
		const text = state.files.get(file);
		if (text === undefined)
			throw new Error(`${where}: ${file} is neither a file the generator makes nor a shared list it adds to`);
		const hunk = readHunk(body, where);
		if (!hunk.some((line) => line.op !== "keep")) throw new Error(`${where}: it changes nothing`);
		if (!hunk.some((line) => line.op !== "add"))
			throw new Error(`${where}: no line kept or removed, to find where it goes`);
		const before = hunk.filter((line) => line.op !== "add").map((line) => line.text);
		const after = hunk.filter((line) => line.op !== "remove").map((line) => line.text);
		const places = placesOf(text, before.join("\n"));
		if (places.length !== 1)
			throw new Error(
				`${where}: its kept and removed lines are in ${file} ${places.length} times, not once (did the template change?)`,
			);
		const at = places[0] ?? 0;
		const changed = text.slice(0, at) + after.join("\n") + text.slice(at + before.join("\n").length);
		state.files.set(file, changed);
		const first = text.slice(0, at).split("\n").length;
		const { ranges } = importsOf(file, changed);
		const inImport = (line: number) => ranges.some(([from, to]) => line >= from && line <= to);
		const shared = state.exercise.shared.has(file);
		const numbers: Array<number | null> = [];
		const expected: string[] = [];
		let line = first;
		for (const each of hunk) {
			if (each.op === "remove") {
				numbers.push(null);
				continue;
			}
			numbers.push(shared ? null : line);
			if (!inImport(line)) expected.push(each.text);
			line++;
		}
		step.lines.push({ file, lines: codeLines(expected) });
		return {
			kind: "change",
			file,
			lang: langOf(file),
			code: hunk.map((each) => each.text).join("\n"),
			ops: hunk.map((each) => each.op),
			numbers,
		};
	};

	/** The first step: the generator's files and shared entries, as the page lists them. */
	const start = (id: string, module: string, lesson: string, body: string[], where: string): Block[] => {
		if (!ID.test(id)) throw new Error(`${where}: an exercise needs an id (words joined by dashes), not "${id}"`);
		if (exercises.some((each) => each.id === id)) throw new Error(`${where}: two exercises named ${id}`);
		if (current?.exercise.module === module) throw new Error(`${where}: a second exercise in one module`);
		const command = body.filter((line) => line.trim() !== "");
		if (command.length !== 1) throw new Error(`${where}: one line, the generator's command`);
		const [line = ""] = command;
		const { names, flags } = readCommand(line);
		const rendered = renderTemplates(FEATURE_TEMPLATES, names, flags);
		const snippets = sharedSnippets(names, flags);
		const files = new Map([...rendered.map((file): [string, string] => [file.target, file.content]), ...snippets]);
		const exercise: Exercise = {
			id,
			module,
			command: line.trim(),
			names,
			flags,
			steps: [],
			trees: [],
			shared: new Set(snippets.keys()),
		};
		exercises.push(exercise);
		current = { exercise, files, step: undefined };
		const step = startStep(current, lesson);
		step.generated = rendered.map((file) => file.target);
		for (const [file, text] of snippets) {
			const { names: imported, ranges } = importsOf(file, text);
			const lines = text
				.split("\n")
				.filter((_, index) => !ranges.some(([from, to]) => index + 1 >= from && index + 1 <= to));
			step.lines.push({ file, lines: codeLines(lines.filter((each) => !each.startsWith("// @new-feature:"))) });
			for (const name of imported) {
				const [module = "", what = ""] = name.split("|");
				step.imports.push({ file, module, name: what });
			}
		}
		step.messages = Object.entries(featureMessages(names, flags)).map(([key, [en, ne]]) => ({ key, en, ne }));
		step.migrations = [{ name: `core_${names.snake}`, sql: "", lines: [] }];
		return [
			{ kind: "code", lang: "sh", code: line.trim() },
			{ kind: "paragraph", text: plainText(`It writes ${rendered.length} files:`) },
			{ kind: "list", ordered: false, items: rendered.map((file) => codeRun(file.target)) },
			{ kind: "paragraph", text: plainText("and adds its entries to these shared files:") },
			{ kind: "list", ordered: false, items: [...snippets.keys()].map(codeRun) },
		];
	};

	return {
		/** The handler of one lesson's exercise blocks (`kind` is a fence of SIKAI_FENCES but quiz). */
		lesson(slug: string, module: string): Fenced {
			if (current && current.exercise.module !== module) current = undefined;
			if (current) startStep(current, slug);
			let before: Map<string, string> | undefined;
			return (kind, info, body) => {
				const where = `\`\`\`${kind} ${info}`.trim();
				if (kind === "exercise") return start(info.trim(), module, slug, body, where);
				const state = current;
				const step = state?.step;
				if (!state || step?.lesson !== slug)
					throw new Error(`${where} outside an exercise (its module's first lesson starts one with \`\`\`exercise)`);
				before ??= new Map(state.files);
				if (kind === "change") {
					const block = change(state, step, info.trim(), body, where);
					const file = block.file;
					const added = importsOf(file, state.files.get(file) ?? "").names;
					const had = importsOf(file, before.get(file) ?? "").names;
					step.imports = step.imports.filter((each) => each.file !== file);
					for (const name of added) {
						if (had.has(name)) continue;
						const [module = "", what = ""] = name.split("|");
						step.imports.push({ file, module, name: what });
					}
					return [block];
				}
				if (kind === "messages") {
					const rows = body
						.filter((line) => line.trim() !== "")
						.map((line) => {
							const parsed = /^([a-z0-9_]+): (.+?) \| (.+)$/.exec(line.trim());
							if (!parsed) throw new Error(`${where}: "${line}" is not "key: English | Nepali"`);
							return { key: parsed[1] ?? "", en: parsed[2] ?? "", ne: parsed[3] ?? "" };
						});
					step.messages.push(...rows);
					return [
						{
							kind: "table",
							head: [plainText("Key"), plainText("English"), plainText("Nepali")],
							rows: rows.map((row) => [codeRun(row.key), plainText(row.en), plainText(row.ne)]),
						},
					];
				}
				if (kind === "migration") {
					const name = info.trim();
					if (!/^[a-z0-9_]+$/.test(name)) throw new Error(`${where}: a migration's name, as db:generate takes it`);
					const sql = body.join("\n").trim();
					const findings = lintMigration(sql);
					if (findings.length > 0)
						throw new Error(`${where}: pnpm db:lint refuses it (${findings.map((each) => each.rule).join(", ")})`);
					step.migrations.push({ name, sql, lines: codeLines(body) });
					return [{ kind: "code", lang: "sql", code: sql, source: `drizzle/NNNN_${name}.sql` }];
				}
				const commands = body.map((line) => line.trim()).filter(Boolean);
				if (commands.length === 0) throw new Error(`${where}: no command`);
				step.commands.push(...commands);
				return [{ kind: "code", lang: "sh", code: commands.join("\n") }];
			};
		},
		/** The exercises, each step titled after its lesson. Throws on a step with nothing to check. */
		finish(titles: ReadonlyMap<string, string>): Exercise[] {
			for (const exercise of exercises) {
				for (const step of exercise.steps) {
					step.title = titles.get(step.lesson) ?? step.lesson;
					const checks = step.lines.length + step.messages.length + step.migrations.length + step.commands.length;
					if (checks === 0)
						throw new Error(`exercise ${exercise.id}: step ${step.n} (${step.lesson}) has nothing to check`);
				}
			}
			return exercises;
		},
		/** Records the files as the lesson `slug` leaves them (the course calls it after each lesson). */
		after(slug: string) {
			if (current?.step?.lesson === slug) current.exercise.trees[current.step.n - 1] = new Map(current.files);
		},
	};
}

/** The learner's checkout, as learn:check reads it: a file's text (undefined when it isn't there), the migrations' names. */
export type Checkout = { read(file: string): string | undefined; migrations(): string[] };

/** What a step finds wrong in a checkout: where, what, and the expected lines to show. */
export type Finding = { file: string; problem: string };

/** The message files both languages live in. */
const MESSAGE_FILES = { en: "messages/en.json", ne: "messages/ne.json" } as const;

/** What is missing or wrong in `checkout` for `step`; empty when the step is done. */
export function checkStep(step: ExerciseStep, checkout: Checkout): Finding[] {
	const findings: Finding[] = [];
	// Not generated yet: one line says so, not one per file, message and list.
	if (step.generated.length > 0 && step.generated.every((file) => checkout.read(file) === undefined))
		return [{ file: `${step.generated.length} files`, problem: "none is there yet: run the generator" }];
	for (const file of step.generated)
		if (checkout.read(file) === undefined) findings.push({ file, problem: "not there: run the generator" });
	for (const { file, lines } of step.lines) {
		const text = checkout.read(file);
		if (text === undefined) {
			if (!step.generated.includes(file)) findings.push({ file, problem: "not there" });
			continue;
		}
		const missing = missingLine(text, lines);
		if (missing !== undefined) findings.push({ file, problem: `expected, in this order, from: ${missing.trim()}` });
	}
	for (const { file, module, name } of step.imports) {
		const text = checkout.read(file);
		if (text === undefined || importsOf(file, text).names.has(`${module}|${name}`)) continue;
		const what = name === "" ? `import "${module}"` : `${name === "*" ? "* as …" : name} from "${module}"`;
		findings.push({ file, problem: `no import of ${what}` });
	}
	findings.push(...checkMessages(step, checkout), ...checkMigrations(step, checkout));
	return findings;
}

/** Each of the step's messages in both files, the Nepali its own (not the English copied). */
function checkMessages(step: ExerciseStep, checkout: Checkout): Finding[] {
	if (step.messages.length === 0) return [];
	const read = (file: string): Record<string, unknown> => {
		try {
			return JSON.parse(checkout.read(file) ?? "{}") as Record<string, unknown>;
		} catch {
			return {};
		}
	};
	const en = read(MESSAGE_FILES.en);
	const ne = read(MESSAGE_FILES.ne);
	const findings: Finding[] = [];
	for (const { key } of step.messages) {
		for (const [file, messages] of [
			[MESSAGE_FILES.en, en],
			[MESSAGE_FILES.ne, ne],
		] as const) {
			const value = messages[key];
			if (typeof value !== "string" || value.trim() === "") findings.push({ file, problem: `no message ${key}` });
		}
		if (typeof en[key] === "string" && en[key] === ne[key])
			findings.push({ file: MESSAGE_FILES.ne, problem: `${key} is the English text: write it in Nepali` });
	}
	return findings;
}

/** Each migration once, holding the expected lines, clean of `pnpm db:lint`'s rules, recorded as shipped. */
function checkMigrations(step: ExerciseStep, checkout: Checkout): Finding[] {
	const findings: Finding[] = [];
	let shipped: Record<string, unknown> = {};
	try {
		shipped = JSON.parse(checkout.read("drizzle/shipped.json") ?? "{}") as Record<string, unknown>;
	} catch {
		// Unreadable: every migration shows as unrecorded below.
	}
	for (const { name, lines } of step.migrations) {
		const files = checkout.migrations().filter((file) => file.replace(/^\d{4}_/, "") === `${name}.sql`);
		const where = `drizzle/NNNN_${name}.sql`;
		if (files.length !== 1) {
			findings.push({
				file: where,
				problem: files.length === 0 ? `no migration named ${name}` : `${files.length} migrations named ${name}`,
			});
			continue;
		}
		const found = files[0] ?? "";
		const file = `drizzle/${found}`;
		const sql = checkout.read(file) ?? "";
		const missing = missingLine(sql, lines);
		if (missing !== undefined) findings.push({ file, problem: `expected, in this order, from: ${missing.trim()}` });
		for (const finding of lintMigration(sql))
			findings.push({ file, problem: `pnpm db:lint: ${finding.rule}: ${finding.message}` });
		if (!(found in shipped)) findings.push({ file, problem: "not recorded: run pnpm db:lint --ship" });
	}
	return findings;
}
