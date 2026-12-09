#!/usr/bin/env node
/**
 * `pnpm api:contracts` (decision 0428): do TMDB and Lichess still answer as the committed fixtures
 * say? Weekly in `.github/workflows/api-contracts.yml`; locally with the recorders' tokens in `.env`.
 *
 * 1. Each recorder (`pnpm tmdb:record`, `pnpm lichess:record`) records into `.data/contracts/recorded`
 *    (`FIXTURES_OUT`), never over `tests/fixtures`, starting from a copy of the committed files: what
 *    it doesn't record again stays (Lichess's `events.ndjson`, the explorer without a token, a list
 *    empty today, and the titles tests name that today's lists no longer hold, like One Piece).
 * 2. Each file recorded again is compared with its committed shape: fields gone, new fields and
 *    changed types (a value that may also be null is not a change), written to
 *    `.data/contracts/report.md` (and the job's summary on CI). That is information: an optional
 *    field missing from today's sample is not a break.
 * 3. The contract itself: the recordings take the committed fixtures' place, and the unit and server
 *    tests that read them run, parsing every answer through the client's Zod schemas. An answer that
 *    doesn't parse shows as the client's own warning or error (`broken`) more often than the same
 *    tests write it on the committed fixtures (run first: some tests break an answer on purpose), or
 *    as a `ZodError` in a failed test that parses a fixture itself. Any other failed test read a
 *    recorded value that changed (the daily puzzle's side): listed, not failed.
 *    The committed fixtures come back afterwards, also when a test fails (a run killed halfway leaves
 *    them in `.data/contracts/committed`; `git checkout -- tests/fixtures` restores them too).
 *
 * Fails when a recording fails or an answer doesn't parse. A provider whose token is missing is
 * skipped locally and fails on CI.
 */
import { spawnSync } from "node:child_process";
import {
	appendFileSync,
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import path from "node:path";

type Provider = {
	name: string;
	/** The committed fixtures, from the repository's root. */
	fixtures: string;
	recorder: string;
	/** The environment variable the recorder can't run without. */
	needs?: string;
	/** Vitest filters: the test files whose path holds one of these read the fixtures. */
	tests: string[];
	/** What the client writes when an answer doesn't parse through its Zod schema: the contract broke. */
	broken: string;
};

const PROVIDERS: Provider[] = [
	// marquee:start
	{
		name: "TMDB",
		fixtures: "tests/fixtures/tmdb",
		recorder: "scripts/record-tmdb-fixtures.ts",
		needs: "TMDB_READ_TOKEN",
		tests: ["marquee"],
		// `parse` in src/server/marquee/tmdb/mappers.ts
		broken: "TMDB: unexpected",
	},
	// marquee:end
	// chaal:start
	{
		name: "Lichess",
		fixtures: "tests/fixtures/lichess",
		recorder: "scripts/record-lichess-fixtures.ts",
		tests: ["chaal"],
		// The client's `json` and `lines` (src/server/chaal/lichess/client.ts)
		broken: "lichess answer changed shape",
	},
	// chaal:end
];

/** Most lines of each kind a file's report lists. */
const LIMIT = 15;

if (existsSync(".env")) process.loadEnvFile(".env");
const ROOT = path.resolve(import.meta.dirname, "..");
const WORK = path.join(ROOT, ".data/contracts");
const at = (relative: string) => path.join(ROOT, relative);
const report: string[] = ["# API contracts", ""];
let failed = false;

/** Each path in a JSON value (`.results[].title`) with the kinds of value seen there. */
type Shape = Map<string, Set<string>>;

function walk(value: unknown, where: string, shape: Shape) {
	const kind = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
	const kinds = shape.get(where) ?? new Set<string>();
	kinds.add(kind);
	shape.set(where, kinds);
	if (Array.isArray(value)) {
		for (const item of value) walk(item, `${where}[]`, shape);
	} else if (value !== null && typeof value === "object") {
		// A key that is an id (a TMDB genre, a year) is one field, not one per id.
		for (const [key, child] of Object.entries(value)) walk(child, `${where}.${/^\d+$/.test(key) ? "#" : key}`, shape);
	}
}

/** The shape of a `.json` or `.ndjson` file (every line of it); null for other files (`.pgn`). */
function shapeOf(file: string): Shape | null {
	const text = readFileSync(file, "utf8");
	const shape: Shape = new Map();
	if (file.endsWith(".ndjson")) {
		for (const line of text.split("\n").filter(Boolean)) walk(JSON.parse(line), "", shape);
	} else if (file.endsWith(".json")) {
		walk(JSON.parse(text), "", shape);
	} else {
		return null;
	}
	return shape;
}

/** The path a field sits in: `.a.b` in `.a`, `.a[].b` in `.a[]`. */
const parentOf = (key: string) => key.slice(0, key.lastIndexOf("."));

/**
 * The fields of one side the other lacks, where the other has the object they sit in: a field of an
 * object that is null today, or of a list empty today, is not gone.
 */
const missing = (from: Shape, other: Shape) =>
	[...from.keys()].filter((key) => key !== "" && !other.has(key) && other.get(parentOf(key))?.has("object"));

function compare(name: string, before: Shape, after: Shape): string[] {
	const gone = missing(before, after);
	const added = missing(after, before);
	const retyped = [...after.entries()].flatMap(([key, kinds]) => {
		const was = before.get(key);
		const fresh = was ? [...kinds].filter((kind) => kind !== "null" && !was.has(kind)) : [];
		return was && fresh.length > 0 ? [`${key || "(root)"}: ${[...was].join("|")} now also ${fresh.join("|")}`] : [];
	});
	const lines: string[] = [];
	const list = (label: string, items: string[]) => {
		if (items.length === 0) return;
		const more = items.length > LIMIT ? ` (and ${items.length - LIMIT} more)` : "";
		lines.push(`- ${label}${more}: ${items.slice(0, LIMIT).join(", ")}`);
	};
	list("gone", gone);
	list("new", added);
	list("changed type", retyped);
	return lines.length > 0 ? [`**${name}**`, ...lines, ""] : [];
}

/** Compares the files written after `since` (recorded again) with the committed ones of the same name. */
function shapeReport(provider: Provider, recorded: string, since: number): string[] {
	const committed = new Set(readdirSync(at(provider.fixtures)));
	const fresh = readdirSync(recorded).filter((name) => statSync(path.join(recorded, name)).mtimeMs > since);
	const both = fresh.filter((name) => committed.has(name)).sort();
	const lines: string[] = [];
	for (const name of both) {
		const before = shapeOf(path.join(at(provider.fixtures), name));
		const after = shapeOf(path.join(recorded, name));
		if (before && after) lines.push(...compare(name, before, after));
	}
	const kept = committed.size - both.length;
	return [
		`## ${provider.name}`,
		"",
		`${both.length} files recorded again and compared, ${fresh.length - both.length} new ones (a list's titles change), ${kept} kept from the committed set.`,
		"",
		...(lines.length > 0 ? lines : ["No field gone, new or changed in the files compared.", ""]),
	];
}

rmSync(WORK, { recursive: true, force: true });
mkdirSync(path.join(WORK, "recorded"), { recursive: true });
mkdirSync(path.join(WORK, "committed"), { recursive: true });

const ready: Array<{ provider: Provider; recorded: string }> = [];
for (const provider of PROVIDERS) {
	if (provider.needs && !process.env[provider.needs]) {
		report.push(`## ${provider.name}`, "", `Skipped: set ${provider.needs}.`, "");
		if (process.env.CI) failed = true;
		continue;
	}
	const recorded = path.join(WORK, "recorded", path.basename(provider.fixtures));
	cpSync(at(provider.fixtures), recorded, { recursive: true });
	const since = Date.now();
	console.log(`api-contracts: recording ${provider.name}`);
	const run = spawnSync(process.execPath, [at(provider.recorder)], {
		cwd: ROOT,
		stdio: "inherit",
		env: { ...process.env, FIXTURES_OUT: recorded },
	});
	if (run.status !== 0) {
		report.push(`## ${provider.name}`, "", `The recording failed (exit ${run.status}): see the log.`, "");
		failed = true;
		continue;
	}
	report.push(...shapeReport(provider, recorded, since));
	ready.push({ provider, recorded });
}

/** The failed tests of a run, from Vitest's JSON report. */
type Failure = { fullName: string; failureMessages: string[] };
type Run = { output: string; failures: Failure[] | null };

/** Runs the tests that read the fixtures there are now; null failures when Vitest wrote no report. */
function runTests(filters: string[], name: string): Run {
	const results = path.join(WORK, `vitest-${name}.json`);
	const run = spawnSync(
		process.execPath,
		[
			at("node_modules/vitest/vitest.mjs"),
			"run",
			"--project",
			"unit",
			"--project",
			"server",
			"--reporter=default",
			"--reporter=json",
			`--outputFile.json=${results}`,
			...filters,
		],
		{ cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
	);
	// Kept to count the client's warnings in; the log still shows it all.
	process.stdout.write(run.stdout ?? "");
	process.stderr.write(run.stderr ?? "");
	type Report = { testResults: Array<{ assertionResults: Array<Failure & { status: string }> }> };
	const parsed = existsSync(results) ? (JSON.parse(readFileSync(results, "utf8")) as Report) : null;
	return {
		output: `${run.stdout ?? ""}\n${run.stderr ?? ""}`,
		failures: parsed
			? parsed.testResults.flatMap((file) => file.assertionResults.filter((test) => test.status === "failed"))
			: null,
	};
}

const count = (text: string, marker: string) => text.split(marker).length - 1;

if (ready.length > 0) {
	const filters = ready.flatMap((entry) => entry.provider.tests);
	// Some tests break an answer on purpose ("an answer of the wrong shape is unavailable"): the
	// committed fixtures' run counts the warnings that are always there.
	console.log("api-contracts: the tests that read the fixtures, on the committed ones");
	const before = runTests(filters, "committed");
	const swapped: typeof ready = [];
	let after: Run = { output: "", failures: null };
	try {
		for (const entry of ready) {
			renameSync(at(entry.provider.fixtures), path.join(WORK, "committed", path.basename(entry.provider.fixtures)));
			renameSync(entry.recorded, at(entry.provider.fixtures));
			swapped.push(entry);
		}
		console.log("api-contracts: the same tests on the new recordings");
		after = runTests(filters, "recorded");
	} finally {
		for (const entry of swapped.reverse()) {
			renameSync(at(entry.provider.fixtures), entry.recorded);
			renameSync(path.join(WORK, "committed", path.basename(entry.provider.fixtures)), at(entry.provider.fixtures));
		}
	}
	report.push("## The contract", "");
	if (!before.failures || before.failures.length > 0) {
		report.push("The tests fail on the committed fixtures too: fix them first (see the log).", "");
		failed = true;
	}
	for (const { provider } of ready) {
		const breaks = count(after.output, provider.broken) - count(before.output, provider.broken);
		report.push(
			breaks <= 0
				? `- ${provider.name}: every answer the tests read parsed through the client's schemas.`
				: `- ${provider.name}: **${breaks} answers did not parse** ("${provider.broken}" in the log). Update the schema in the client, then re-record.`,
		);
		if (breaks > 0) failed = true;
	}
	const failures = after.failures ?? [];
	// A unit test that parses a fixture with the schema itself fails with Zod's own error.
	const unfit = failures.filter((test) => test.failureMessages.some((message) => message.includes("ZodError")));
	for (const test of unfit) report.push(`- **ZodError in** ${test.fullName}: a schema no longer fits an answer.`);
	if (unfit.length > 0) failed = true;
	report.push("");
	if (!after.failures) {
		report.push("Vitest wrote no report on the new recordings: see the log.", "");
		failed = true;
	}
	// A test that names today's values (the daily puzzle's side, a tournament's round) fails on a new
	// recording without the contract breaking: information for the next re-record.
	const drift = failures.filter((test) => !unfit.includes(test)).map((test) => test.fullName);
	if (drift.length > 0) {
		const more = drift.length > LIMIT ? `, and ${drift.length - LIMIT} more` : "";
		report.push(
			`${drift.length} tests read a recorded value that changed (a re-record must update them${more}):`,
			"",
			...drift.slice(0, LIMIT).map((name) => `- ${name}`),
			"",
		);
	}
}

const text = report.join("\n");
writeFileSync(path.join(WORK, "report.md"), text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
console.log(text);
process.exit(failed ? 1 : 0);
