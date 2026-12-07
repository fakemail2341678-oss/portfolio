/**
 * What changed, and how far each narrowed gate reaches because of it (decision 0280). `pnpm gates`
 * without `--full` runs each gate over what the changed files can affect; the rules for each gate
 * are in docs/guides/testing.md ("pnpm gates").
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

/** One command a gate runs, with any variables it adds to the environment. */
export type Step = { command: string[]; env?: Record<string, string> };

/** What a gate will do: its scope in words and its commands, or why it has nothing to run. */
export type Plan = { scope: string; steps: Step[] } | { scope: string; skip: true };

/** The changed files a narrowed run is about; empty in a full run. */
export type Changes = {
	full: boolean;
	/** Every changed path, with forward slashes. */
	files: string[];
	/** The changed paths that still exist. */
	present: string[];
	/** Since when, in words, for the run's first line. */
	since: string;
	/** The e2e gate's `--grep`, when the run was given one. */
	e2eGrep: string | undefined;
};

/** A gate that runs one command over everything. */
export const whole = (...command: string[]): Plan => ({ scope: "everything", steps: [{ command }] });

/** A pnpm command. */
export const pnpm = (...command: string[]) => ["pnpm", ...command];

const git = (...args: string[]) =>
	execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
		.split(/\r?\n/)
		.filter(Boolean);

/** The files changed since `base`, or not yet committed, or (with a clean tree) in the last commit. */
export function readChanges({ full, base, e2eGrep }: { full: boolean; base?: string; e2eGrep?: string }): Changes {
	if (full) return { full, files: [], present: [], since: "", e2eGrep };
	const untracked = git("ls-files", "--others", "--exclude-standard");
	let files: string[];
	let since: string;
	const uncommitted = [...new Set([...git("diff", "--name-only", "HEAD"), ...untracked])];
	if (base) {
		files = [...new Set([...git("diff", "--name-only", base), ...untracked])];
		since = base;
	} else if (uncommitted.length > 0) {
		files = uncommitted;
		since = "the last commit (not yet committed)";
	} else {
		files = git("diff", "--name-only", "HEAD~1", "HEAD");
		since = "the commit before the last (the tree is clean)";
	}
	files = files.map((file) => file.replaceAll("\\", "/"));
	return { full, files, present: files.filter((file) => existsSync(file)), since, e2eGrep };
}

const any = (changes: Changes, pattern: RegExp) => changes.files.some((file) => pattern.test(file));

/** The most files a narrowed gate lists on its command line; past it the gate runs whole. */
const MAX_LISTED = 150;

/** G2: Biome over the changed files. */
export function checkPlan(changes: Changes): Plan {
	if (changes.full) return whole(...pnpm("check"));
	const { present } = changes;
	// A long list overflows Windows' command line (8,191 characters); Biome is quick over everything anyway.
	if (present.length === 0 || present.length > MAX_LISTED) return whole(...pnpm("check"));
	return {
		scope: `${present.length} changed file${present.length === 1 ? "" : "s"}`,
		steps: [{ command: pnpm("check", "--no-errors-on-unmatched", "--files-ignore-unknown=true", ...present) }],
	};
}

/** G6: the migrations match the schema; narrowed, only when the schema or the migrations changed. */
export function schemaPlan(changes: Changes): Plan {
	if (!changes.full && !any(changes, /^(drizzle\/|src\/server\/db\/schema|drizzle\.config\.ts)/)) {
		return { scope: "neither the schema nor a migration changed", skip: true };
	}
	return whole("node", "scripts/gates/schema-matches.ts");
}

// ---------------------------------------------------------------------------------------------
// Vitest
// ---------------------------------------------------------------------------------------------

/** Anything here changes what every test of its kind does, so the suite runs whole. */
export const TEST_SETUP =
	/^(vitest\.config\.ts|package\.json|pnpm-lock\.yaml|tsconfig\.json|drizzle\/|tests\/(setup|utils)\/|scripts\/lib\/workers\.ts)/;
const CODE = /\.(ts|tsx|mts|mjs|js|jsx|css|json)$/;

/** Every Vitest file under tests/. */
export function allTestFiles(): string[] {
	const found: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const file = `${dir}/${entry.name}`;
			if (entry.isDirectory()) walk(file);
			else if (/\.test\.tsx?$/.test(entry.name)) found.push(file);
		}
	};
	walk("tests");
	return found;
}

/** Tests that read the source as files (the guards): no import leads to them, so they always run. */
export function guardTests(): string[] {
	return allTestFiles().filter((file) => /from "node:fs"|import\.meta\.glob/.test(readFileSync(file, "utf8")));
}

/** Property tests: the files that use fast-check. */
export function propertyTests(): string[] {
	return allTestFiles().filter((file) => /from "fast-check"/.test(readFileSync(file, "utf8")));
}

/** The changed code `vitest related` is given, or "whole" when a change reaches every test. */
export function relatedFiles(changes: Changes): string[] | "whole" {
	if (changes.full || any(changes, TEST_SETUP)) return "whole";
	const code = changes.present.filter(
		(file) => CODE.test(file) && /^(src|tests|scripts|e2e|messages|\.storybook)\//.test(file),
	);
	const guards = guardTests();
	// As `checkPlan`: past MAX_LISTED files the list overflows Windows' command line.
	if (code.length + guards.length > MAX_LISTED) return "whole";
	return [...new Set([...code, ...guards])];
}

// ---------------------------------------------------------------------------------------------
// Storybook
// ---------------------------------------------------------------------------------------------

/** Shared by every story: a change here runs them all. */
const STORY_SETUP =
	/^(\.storybook\/|vitest\.config\.ts|package\.json|pnpm-lock\.yaml|src\/(styles|lib|hooks|paraglide)\/|src\/components\/ui\/|messages\/)/;

function hasStories(dir: string): boolean {
	return readdirSync(dir, { withFileTypes: true }).some((entry) =>
		entry.isDirectory() ? hasStories(`${dir}/${entry.name}`) : /\.stories\.tsx?$/.test(entry.name),
	);
}

/** G16 and G17: the stories near a change (their feature, or their folder under src/components). */
export function storyPlan(changes: Changes, command: string[]): Plan {
	if (changes.full || any(changes, STORY_SETUP)) return whole(...command);
	const folders = new Set<string>();
	for (const file of changes.present) {
		const match = /^(src\/(?:features|components)\/[^/]+)\//.exec(file);
		if (match?.[1] && hasStories(match[1])) folders.add(match[1]);
	}
	if (folders.size === 0) return { scope: "no story is near a changed file", skip: true };
	const list = [...folders].sort().join(",");
	return { scope: list.replaceAll(",", ", "), steps: [{ command, env: { STORIES_ONLY: list } }] };
}

// ---------------------------------------------------------------------------------------------
// Playwright
// ---------------------------------------------------------------------------------------------

/** A change here can show on any page. */
const PAGE_SETUP =
	/^(src\/(components|lib|hooks|styles|server\/(?!taskline|marquee|chaal|kharcha|portfolio|apps))|src\/(router|routes\/__root|start|server)\.tsx?$|e2e\/(support|harness)\/|playwright\.config\.ts|messages\/|vite\.config\.ts|vite\/|package\.json|pnpm-lock\.yaml|drizzle\/)/;

/** Stories and unit tests are in no page. */
const NOT_A_PAGE = /\.(stories|test)\.tsx?$/;

/** Words that name a changed layer or flow; Playwright's --grep finds them in page paths, titles and file names. */
function e2eWords(changes: Changes): string[] {
	const words = new Set<string>();
	for (const file of changes.files.filter((each) => !NOT_A_PAGE.test(each))) {
		const layer = /^src\/(?:features|functions|server)\/([a-z0-9-]+)\//.exec(file)?.[1];
		if (layer && !/^(db|auth|email|attachments|routes|plugins)$/.test(layer)) words.add(layer.replace(/-admin$/, ""));
		const route = /^src\/routes\/(?:_[a-z]+\/)*_?([a-z0-9-]+)/.exec(file)?.[1];
		// A layout's own index is its "/" page, which the review's titles show as " / ". A route.tsx is a
		// layout: its pages are found by their own words, or by the shared-code step.
		if (route === "index") words.add(" / ");
		else if (route && route !== "route") words.add(route);
		const flow = /^e2e\/flows\/([a-z0-9-]+)\.spec\.ts$/.exec(file)?.[1];
		if (flow) words.add(`flows.${flow}\\.spec`);
	}
	return [...words].sort();
}

/**
 * G18–G20 narrowed: Playwright's arguments for each run, or "whole". `projects` limits the runs to
 * the projects of the gates chosen.
 */
export function e2eRuns(changes: Changes): { scope: string; runs: string[][] } | "whole" {
	if (changes.full) return "whole";
	if (changes.e2eGrep) return { scope: `--grep "${changes.e2eGrep}"`, runs: [["--grep", changes.e2eGrep]] };
	const words = e2eWords(changes);
	const runs: string[][] = [];
	const scope: string[] = [];
	if (words.length > 0) {
		// In brackets, so Git Bash doesn't take a leading slash for a path; here there is none, but the rule holds.
		// A word can match nothing (a server folder no page is named after): that is no failure.
		runs.push(["--grep", `(${words.join("|")})`, "--pass-with-no-tests"]);
		scope.push(`pages and flows matching ${words.join(", ")}`);
	}
	if (changes.files.some((file) => PAGE_SETUP.test(file) && !NOT_A_PAGE.test(file))) {
		// Shared code: every page once (English, light, 1280), not in its twelve variants.
		runs.push(["--project", "review", "--grep", "light 1280 en$"]);
		scope.push("every page once (shared code changed)");
	}
	return { scope: scope.join("; "), runs };
}
