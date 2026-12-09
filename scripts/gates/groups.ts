/**
 * Gates that share one run (decision 0399): Vitest's unit, components and server projects with
 * coverage are one run for G8, G10–G15 and G44, Playwright's flows and review one run for G18–G20. A
 * group runs once with a JSON reporter beside the usual one, and each gate's result is read from
 * the files that belong to it.
 */
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import {
	allTestFiles,
	type Changes,
	e2eRuns,
	guardTests,
	type Plan,
	pnpm,
	propertyTests,
	relatedFiles,
	type Step,
} from "./scope.ts";

/**
 * A gate's result from a group run, with what it covered or why it failed, and the e2e tests that
 * passed only on their retry (Playwright's `flaky`).
 */
export type GroupResult = { passed: boolean; note: string; flaky?: string[] } | { notRun: string };

const REPORTS = path.join(".data", "gates");
const posix = (file: string) => path.relative(process.cwd(), file).replaceAll("\\", "/");
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// ---------------------------------------------------------------------------------------------
// Vitest: G8, G10–G15, G44
// ---------------------------------------------------------------------------------------------

/** The gates Vitest's one run decides. */
export const VITEST_GATES = ["G8", "G10", "G11", "G12", "G13", "G14", "G15", "G44"];

const PROJECT_OF: Record<string, string> = { G10: "unit", G11: "components", G12: "server" };
const VITEST_REPORT = path.join(REPORTS, "vitest.json");

/** The gates that own some files of the run, not a project. */
type Subset = "G8" | "G13" | "G14" | "G44";

/**
 * The test files each subset gate owns: G8 the decisions index, G13 the property tests, G14 the
 * guards, G44 the screen reader suite (decision 0411).
 */
function subsetFiles(): Record<Subset, Set<string>> {
	return {
		G8: new Set(["tests/unit/decisions-index.test.ts"]),
		G13: new Set(propertyTests()),
		// The guards read the source as files; the access matrices, route SEO and function guards check every row.
		G14: new Set([...guardTests(), ...allTestFiles().filter((file) => MATRIX.test(file))]),
		G44: new Set(allTestFiles().filter((file) => SCREEN_READER.test(file))),
	};
}

/** The test files G14 adds beyond the ones that read the source: the access matrices and guard checks. */
const MATRIX = /(-access|route-seo|functions-guards)\.test\.tsx?$/;

/** G44's files: `<subject>-screen-reader.test.tsx`, in the components project (Guidepup's virtual screen reader in jsdom). */
const SCREEN_READER = /-screen-reader\.test\.tsx?$/;

/** The plan of Vitest's run for the chosen gates of the group. */
export function vitestPlan(changes: Changes, chosen: string[]): Plan {
	rmSync(VITEST_REPORT, { force: true });
	const reporters = ["--reporter=default", "--reporter=json", `--outputFile.json=${VITEST_REPORT}`];
	const everyProject = ["--project", "unit", "--project", "components", "--project", "server"];
	if (chosen.includes("G15")) {
		// Whole, with coverage and its floors as CI runs it (Part 9 Task 123); narrowed runs measure no floor.
		return {
			scope: "every test, with coverage and its floors",
			steps: [
				{ command: pnpm("exec", "vitest", "run", ...everyProject, "--coverage", ...reporters) },
				{ command: ["node", "scripts/coverage-report.ts"] },
			],
		};
	}
	const projects = chosen.flatMap((id) => (PROJECT_OF[id] ? ["--project", PROJECT_OF[id]] : []));
	if (projects.length === 0) {
		// Only the subset gates: their files, in whichever project holds them.
		const subsets = subsetFiles();
		const files = chosen.flatMap((id) => [...(subsets[id as Subset] ?? [])]);
		return {
			scope: plural(new Set(files).size, "test file"),
			steps: [{ command: pnpm("exec", "vitest", "run", ...new Set(files), ...everyProject, ...reporters) }],
		};
	}
	const related = relatedFiles(changes);
	const step: Step =
		related === "whole"
			? { command: pnpm("exec", "vitest", "run", ...projects, ...reporters) }
			: { command: pnpm("exec", "vitest", "related", ...related, "--run", ...projects, ...reporters) };
	return {
		scope:
			related === "whole"
				? "every test of the chosen projects"
				: `tests that import a changed file, and the ones that read the source (${plural(related.length, "path")})`,
		steps: [step],
	};
}

type VitestReport = {
	numFailedTests: number;
	numFailedTestSuites: number;
	testResults: Array<{ name: string; status: string }>;
};

/** Each chosen gate's result from the run's report and its steps' exit codes. */
export function vitestResults(chosen: string[], exitCodes: number[]): Record<string, GroupResult> {
	const results: Record<string, GroupResult> = {};
	if (!existsSync(VITEST_REPORT)) {
		for (const id of chosen) results[id] = { passed: false, note: "Vitest did not finish: see the log above" };
		return results;
	}
	const report = JSON.parse(readFileSync(VITEST_REPORT, "utf8")) as VitestReport;
	const files = report.testResults.map((each) => ({ file: posix(each.name), failed: each.status === "failed" }));
	const subsets = subsetFiles();
	const owns = (id: string, file: string) => {
		if (PROJECT_OF[id]) return file.startsWith(`tests/${PROJECT_OF[id]}/`);
		if (id === "G8" || id === "G13" || id === "G14" || id === "G44") return subsets[id].has(file);
		return false;
	};
	const anyFailed = files.some((each) => each.failed);
	for (const id of chosen) {
		if (id === "G15") {
			if (anyFailed) results[id] = { notRun: "tests failed, so the floors were not judged" };
			else if (exitCodes[0] !== 0)
				results[id] = { passed: false, note: "under a coverage floor (or an unhandled error): see the log" };
			else if ((exitCodes[1] ?? 0) !== 0) results[id] = { passed: false, note: "the coverage report failed" };
			else results[id] = { passed: true, note: "every floor held" };
			continue;
		}
		const mine = files.filter((each) => owns(id, each.file));
		const failed = mine.filter((each) => each.failed);
		results[id] =
			failed.length > 0
				? {
						passed: false,
						note: `${failed.length} of ${plural(mine.length, "file")} failed: ${failed.map((each) => each.file).join(", ")}`,
					}
				: { passed: true, note: plural(mine.length, "file") };
	}
	// The run failed, yet no file did: an unhandled error, charged to every gate but the floors.
	if (exitCodes[0] !== 0 && !anyFailed && !chosen.includes("G15")) {
		for (const id of chosen) results[id] = { passed: false, note: "Vitest failed outside a test: see the log" };
	}
	return results;
}

// ---------------------------------------------------------------------------------------------
// Playwright: G18–G20
// ---------------------------------------------------------------------------------------------

/** The gates Playwright's flows and review decide. */
export const E2E_GATES = ["G18", "G19", "G20"];

/** G20's flows: keyboard only and no JavaScript. */
const KEYBOARD_NO_JS = /flows\/(keyboard|no-js)\.spec\.ts$/;

const e2eReport = (index: number) => path.join(REPORTS, `playwright-${index}.json`);

/** The plan of Playwright's runs for the chosen gates of the group. */
export function e2ePlan(changes: Changes, chosen: string[]): Plan {
	for (let index = 0; index < 10; index++) rmSync(e2eReport(index), { force: true });
	// With "=": `--project` takes several values, so a file filter after it would be read as one.
	const projects = [
		...(chosen.includes("G18") || chosen.includes("G20") ? ["--project=flows"] : []),
		...(chosen.includes("G19") ? ["--project=review"] : []),
	];
	// Only G20: its two files.
	const only20 = chosen.length === 1 && chosen[0] === "G20" ? ["flows/keyboard.spec", "flows/no-js.spec"] : [];
	const wholeScope =
		only20.length > 0 ? "the keyboard-only and no-JS flows" : "every flow and page of the chosen gates";
	const narrowed = e2eRuns(changes);
	const runs =
		narrowed === "whole"
			? [[...projects, ...only20]]
			: narrowed.runs
					// The shared-code run is the review's (G19): left out when G19 isn't chosen.
					.filter((run) => !run.includes("--project") || chosen.includes("G19"))
					.map((run) => (run.includes("--project") ? run : [...projects, ...only20, ...run]));
	if (runs.length === 0) return { scope: "no changed file is part of a page or a flow", skip: true };
	return {
		scope: narrowed === "whole" ? wholeScope : narrowed.scope,
		steps: runs.map((run, index) => ({
			command: pnpm("exec", "playwright", "test", ...run),
			env: { E2E_JSON_REPORT: e2eReport(index) },
		})),
	};
}

type Suite = {
	file?: string;
	specs?: Array<{ title: string; tests: Array<{ projectName: string; status: string }> }>;
	suites?: Suite[];
};

/** Each chosen gate's result from the runs' reports and their exit codes. */
export function e2eResults(chosen: string[], exitCodes: number[]): Record<string, GroupResult> {
	const tests: Array<{ gate: string; failed: boolean; flaky: boolean; name: string }> = [];
	let missing = false;
	exitCodes.forEach((_, index) => {
		const file = e2eReport(index);
		if (!existsSync(file)) {
			missing = true;
			return;
		}
		const walk = (suite: Suite, fileName: string) => {
			const name = suite.file ?? fileName;
			for (const spec of suite.specs ?? []) {
				for (const test of spec.tests) {
					const gate = test.projectName === "review" ? "G19" : KEYBOARD_NO_JS.test(name) ? "G20" : "G18";
					tests.push({
						gate,
						failed: test.status === "unexpected",
						flaky: test.status === "flaky",
						name: `${name}: ${spec.title}`,
					});
				}
			}
			for (const child of suite.suites ?? []) walk(child, name);
		};
		for (const suite of (JSON.parse(readFileSync(file, "utf8")) as { suites: Suite[] }).suites) walk(suite, "");
	});
	const results: Record<string, GroupResult> = {};
	const anyFailed = tests.some((test) => test.failed);
	for (const id of chosen) {
		const mine = tests.filter((test) => test.gate === id);
		const failed = mine.filter((test) => test.failed);
		const flaky = mine.filter((test) => test.flaky).map((test) => test.name);
		const flakyNote = flaky.length > 0 ? `, ${flaky.length} flaky` : "";
		if (failed.length > 0) {
			const shown = failed.slice(0, 5).map((test) => test.name);
			results[id] = {
				passed: false,
				note: `${failed.length} of ${plural(mine.length, "test")} failed${flakyNote}: ${shown.join("; ")}${failed.length > 5 ? "; …" : ""}`,
				flaky,
			};
		} else if (missing || (exitCodes.some((code) => code !== 0) && !anyFailed)) {
			results[id] = { passed: false, note: "Playwright did not finish (the server or the run failed): see the log" };
		} else {
			results[id] = { passed: true, note: `${plural(mine.length, "test")}${flakyNote}`, flaky };
		}
	}
	return results;
}
