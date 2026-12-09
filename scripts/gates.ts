/**
 * `pnpm gates`: the 44 gates of docs/guides/testing.md ("The 44 gates") in one command (decisions
 * 0296, 0399). It never stops at a failure: every chosen gate runs, and the report lists each as
 * passed, FAILED, not run (with the reason), nothing to run, not built yet, or CI only.
 *
 *   pnpm gates                  # the quick gates, narrowed to what changed (decision 0280)
 *   pnpm gates --full           # all 44, each whole: "run the gates"
 *   pnpm gates --failed         # the gates the last run reported FAILED or not run
 *   pnpm gates --list           # print what would run, and run nothing
 *   pnpm gates --only=G12,G33   # some gates, by id or name (`test` and `e2e` name their groups)
 *   pnpm gates --skip=e2e       # all but some
 *   pnpm gates --base=main      # "changed" means changed since that commit (default: not yet committed,
 *                               #   or the last commit when the tree is clean)
 *   pnpm gates --e2e="kharcha"  # the e2e gates' --grep, in place of the one worked out from the changes
 *   pnpm gates:clean            # stop what a killed run left behind: runners, servers, automated Chromes
 *
 * The order shares work: static checks, Vitest, the stories, the builds, everything against the
 * built server, the long suites, then Docker. The e2e harness and Docker Desktop are started when
 * the first gate that needs them is reached and stopped at the end if this run started them.
 * Pinned binaries are fetched by `pnpm tools:install` when a gate needs one. `.data/gates/last.json`
 * keeps the report. Worker counts come from the machine's free memory (scripts/lib/workers.ts).
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { stopLeftovers } from "./gates/clean.ts";
import {
	E2E_GATES,
	e2ePlan,
	e2eResults,
	type GroupResult,
	VITEST_GATES,
	vitestPlan,
	vitestResults,
} from "./gates/groups.ts";
import { ALIASES, GATES, type Gate, type Need, STAGES } from "./gates/registry.ts";
import { type Plan, readChanges, type Step } from "./gates/scope.ts";
import { ensureDocker, ensureHarness, type Ready, stopDocker, stopHarness } from "./gates/services.ts";
import { hasTool, TOOLS, type Tool } from "./lib/tools.ts";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) =>
	args.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3) ?? undefined;
const list = (name: string) =>
	(option(name) ?? "")
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean);

if (flag("clean")) {
	stopLeftovers();
	process.exit(0);
}

const LAST = path.join(".data", "gates", "last.json");

type Result = "passed" | "FAILED" | "not run" | "nothing to run" | "not built" | "CI only";
type Row = { id: string; name: string; result: Result; ms: number; scope: string };

// ---------------------------------------------------------------------------------------------
// Which gates
// ---------------------------------------------------------------------------------------------

/** The last run's report, for `--failed`. */
function readLast(): { full: boolean; rows: Row[] } {
	if (!existsSync(LAST)) {
		console.error(`[gates] --failed reads ${LAST}, and there is none yet: run the gates first.`);
		process.exit(2);
	}
	return JSON.parse(readFileSync(LAST, "utf8")) as { full: boolean; rows: Row[] };
}
const last = flag("failed") ? readLast() : undefined;

// `--failed` reruns the gates as the last run ran them: whole after `--full`.
const full = flag("full") || Boolean(last?.full);
const byId = new Map(GATES.map((gate) => [gate.id, gate]));

/** Ids for names, ids and aliases; exits on an unknown one. */
function resolve(names: string[]): string[] {
	const unknown: string[] = [];
	const ids = names.flatMap((name) => {
		const upper = name.toUpperCase();
		if (byId.has(upper)) return [upper];
		const gate = GATES.find((each) => each.name === name);
		if (gate) return [gate.id];
		if (ALIASES[name]) return ALIASES[name];
		unknown.push(name);
		return [];
	});
	if (unknown.length > 0) {
		console.error(
			`[gates] no gate is called ${unknown.join(", ")}. The gates: ${GATES.map((gate) => `${gate.id} ${gate.name}`).join(", ")}; groups: ${Object.keys(ALIASES).join(", ")}.`,
		);
		process.exit(2);
	}
	return ids;
}

const only = last
	? last.rows.filter((row) => row.result === "FAILED" || row.result === "not run").map((row) => row.id)
	: resolve(list("only"));
const skipped = new Set(resolve(list("skip")));
const asked = flag("failed") || list("only").length > 0;
const chosen = GATES.filter(
	(gate) => (asked ? only.includes(gate.id) : full || gate.narrowed) && !skipped.has(gate.id),
).sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage));
const chosenIds = chosen.map((gate) => gate.id);

const changes = readChanges({ full, base: option("base"), e2eGrep: option("e2e") });

// ---------------------------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------------------------

const groupIds = {
	vitest: VITEST_GATES.filter((id) => chosenIds.includes(id)),
	e2e: E2E_GATES.filter((id) => chosenIds.includes(id)),
};
const groupPlans = {
	vitest: groupIds.vitest.length > 0 ? vitestPlan(changes, groupIds.vitest) : undefined,
	e2e: groupIds.e2e.length > 0 ? e2ePlan(changes, groupIds.e2e) : undefined,
};

function planOf(gate: Gate): Plan | undefined {
	if ("plan" in gate.how) return gate.how.plan(changes);
	if ("group" in gate.how) return groupPlans[gate.how.group];
	return undefined;
}
const plans = new Map(chosen.map((gate) => [gate.id, planOf(gate)]));

const quote = (word: string) => (/[\s"|()$^&<>]/.test(word) ? `"${word.replaceAll('"', '\\"')}"` : word);
const show = (step: Step) =>
	[...Object.entries(step.env ?? {}).map(([key, value]) => `${key}=${value}`), ...step.command.map(quote)].join(" ");

console.log(
	asked
		? `[gates] ${chosenIds.join(", ")}${full ? ", whole" : changes.files.length > 0 ? `, narrowed to ${changes.files.length} changed files` : ""}`
		: full
			? "[gates] all 44 gates, each whole"
			: `[gates] the quick gates, narrowed to ${changes.files.length} file${changes.files.length === 1 ? "" : "s"} changed since ${changes.since}`,
);

if (flag("list")) {
	const shownGroups = new Set<string>();
	for (const gate of chosen) {
		const how = gate.how;
		if ("notBuilt" in how) console.log(`\n${gate.id} ${gate.name}: not built yet (plan Task ${how.notBuilt})`);
		else if ("ciOnly" in how) console.log(`\n${gate.id} ${gate.name}: CI only (${how.ciOnly})`);
		else {
			const plan = plans.get(gate.id);
			const group = "group" in how ? how.group : undefined;
			if (group && shownGroups.has(group)) {
				console.log(`\n${gate.id} ${gate.name}: in the ${group} run above`);
				continue;
			}
			if (group) shownGroups.add(group);
			console.log(`\n${gate.id} ${gate.name}${group ? ` (with ${groupIds[group].join(", ")})` : ""}: ${plan?.scope}`);
			if (gate.needs) console.log(`  needs: ${gate.needs.join(", ")}`);
			if (plan && !("skip" in plan)) for (const step of plan.steps) console.log(`  ${show(step)}`);
		}
	}
	process.exit(0);
}

// ---------------------------------------------------------------------------------------------
// Running
// ---------------------------------------------------------------------------------------------

function runStep(step: Step): Promise<number> {
	return new Promise((done) => {
		// Through the shell: `pnpm` is a script on Windows. Every word is quoted for it.
		const child = spawn(step.command.map(quote).join(" "), {
			stdio: "inherit",
			shell: true,
			env: { ...process.env, ...step.env },
		});
		child.on("exit", (code) => done(code ?? 1));
		child.on("error", () => done(1));
	});
}

/** Every step, even after one fails (a group's report needs each exit code). */
async function runSteps(steps: Step[]): Promise<number[]> {
	const codes: number[] = [];
	for (const step of steps) {
		console.log(`[gates] $ ${show(step)}`);
		codes.push(await runStep(step));
	}
	return codes;
}

/** The share of processor time that was not idle over one second, all threads together. */
async function busyPercent() {
	const read = () =>
		os.cpus().reduce(
			(sum, cpu) => ({
				idle: sum.idle + cpu.times.idle,
				all: sum.all + Object.values(cpu.times).reduce((a, b) => a + b, 0),
			}),
			{ idle: 0, all: 0 },
		);
	const before = read();
	await new Promise((done) => setTimeout(done, 1000));
	const after = read();
	const all = after.all - before.all;
	return all === 0 ? 0 : Math.round((1 - (after.idle - before.idle) / all) * 100);
}

/** The variables in `.env`, by name (values unread: a need only asks whether one is set). */
function envFileNames(): Set<string> {
	if (!existsSync(".env")) return new Set();
	return new Set(
		readFileSync(".env", "utf8")
			.split(/\r?\n/)
			.map((line) => /^\s*([A-Z0-9_]+)\s*=\s*\S/.exec(line)?.[1])
			.filter((name): name is string => Boolean(name)),
	);
}

const readiness = new Map<Need, Ready>();
async function provide(need: Need): Promise<Ready> {
	const known = readiness.get(need);
	if (known) return known;
	let ready: Ready;
	if (need === "harness") ready = await ensureHarness();
	else if (need === "docker") ready = ensureDocker();
	else if (need.startsWith("env:")) {
		const name = need.slice(4);
		ready =
			process.env[name] || envFileNames().has(name)
				? { ok: true }
				: { ok: false, reason: `${name} is not set (.env or the environment)` };
	} else {
		const tool = need as Tool;
		if (!hasTool(tool)) {
			console.log(`[gates] fetching ${tool} ${TOOLS[tool].version} (pnpm tools:install)`);
			spawnSync(process.execPath, ["scripts/tools-install.ts", tool], { stdio: "inherit" });
		}
		ready = hasTool(tool)
			? { ok: true }
			: { ok: false, reason: `${tool} would not install (pnpm tools:install ${tool})` };
	}
	readiness.set(need, ready);
	return ready;
}

/** What the gate needs, here: Playwright's gates in CI let Playwright start its own server (no reuse there). */
const needsOf = (gate: Gate) =>
	(gate.needs ?? []).filter((need) => !(process.env.CI && need === "harness" && gate.playwright));

const seconds = (ms: number) =>
	ms >= 60_000 ? `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s` : `${(ms / 1000).toFixed(1)} s`;

const busy = await busyPercent();
if (busy > 15)
	console.warn(`[gates] the machine is ${busy}% busy before the first gate: the times below include that load`);
const freeMb = Math.round(os.freemem() / 1024 / 1024);
if (freeMb < 3000)
	console.warn(`[gates] ${freeMb} MB of memory is free: the suites will run on fewer workers (scripts/lib/workers.ts)`);

const rows = new Map<string, Row>();
/** The e2e tests that passed only on their retry, by gate: listed under the report. */
const flaky = new Map<string, string[]>();
const record = (gate: Gate, result: Result, scope: string, ms = 0) =>
	rows.set(gate.id, { id: gate.id, name: gate.name, result, ms, scope });

async function runGroup(group: "vitest" | "e2e", gates: Gate[]) {
	const plan = groupPlans[group];
	if (!plan) return;
	if ("skip" in plan) {
		for (const gate of gates) record(gate, "nothing to run", plan.scope);
		return;
	}
	console.log(`\n[gates] ${gates.map((gate) => gate.id).join(", ")}: ${plan.scope}`);
	const started = performance.now();
	const codes = await runSteps(plan.steps);
	const ms = performance.now() - started;
	const results: Record<string, GroupResult> =
		group === "vitest" ? vitestResults(groupIds.vitest, codes) : e2eResults(groupIds.e2e, codes);
	for (const gate of gates) {
		const result = results[gate.id];
		if (!result) record(gate, "FAILED", "no result was read for it", ms);
		else if ("notRun" in result) record(gate, "not run", result.notRun, ms);
		else {
			record(gate, result.passed ? "passed" : "FAILED", `${plan.scope}: ${result.note}`, ms);
			if (result.flaky?.length) flaky.set(gate.id, result.flaky);
		}
	}
}

try {
	const doneGroups = new Set<string>();
	for (const gate of chosen) {
		const how = gate.how;
		if ("notBuilt" in how) {
			record(gate, "not built", `plan Task ${how.notBuilt} builds it`);
			continue;
		}
		if ("ciOnly" in how) {
			record(gate, "CI only", how.ciOnly);
			continue;
		}
		if (gate.platform && gate.platform.only !== process.platform) {
			record(gate, "not run", gate.platform.reason);
			continue;
		}
		const group = "group" in how ? how.group : undefined;
		if (group && doneGroups.has(group)) continue;
		const members = group ? chosen.filter((each) => "group" in each.how && each.how.group === group) : [gate];
		const plan = plans.get(gate.id);
		if (plan && "skip" in plan) {
			for (const member of members) record(member, "nothing to run", plan.scope);
			if (group) doneGroups.add(group);
			continue;
		}
		let missing: string | undefined;
		for (const need of new Set(members.flatMap(needsOf))) {
			const ready = await provide(need);
			if (!ready.ok) {
				missing = ready.reason;
				break;
			}
		}
		if (missing) {
			for (const member of members) record(member, "not run", missing);
			if (group) doneGroups.add(group);
			continue;
		}
		if (group) {
			await runGroup(group, members);
			doneGroups.add(group);
			continue;
		}
		if (!plan || "skip" in plan) continue;
		console.log(`\n[gates] ${gate.id} ${gate.name}: ${plan.scope}`);
		const started = performance.now();
		const codes = await runSteps(plan.steps);
		record(gate, codes.every((code) => code === 0) ? "passed" : "FAILED", plan.scope, performance.now() - started);
	}
} finally {
	stopHarness();
	stopDocker();
}

// ---------------------------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------------------------

const report = GATES.flatMap((gate) => rows.get(gate.id) ?? []);
const width = (key: "id" | "name" | "result") => Math.max(...report.map((row) => row[key].length), key.length);
const line = (id: string, name: string, result: string, time: string, scope: string) =>
	`${id.padEnd(width("id"))}  ${name.padEnd(width("name"))}  ${result.padEnd(width("result"))}  ${time.padStart(12)}  ${scope}`;
console.log(`\n${line("id", "name", "result", "time", "scope")}`);
const shownGroupTimes = new Set<number>();
for (const row of report) {
	// A group's time is shown once, on its first gate.
	const time = row.ms && !shownGroupTimes.has(row.ms) ? seconds(row.ms) : "";
	shownGroupTimes.add(row.ms);
	console.log(line(row.id, row.name, row.result, time, row.scope));
}
const total = [...new Set(report.map((row) => row.ms))].reduce((sum, ms) => sum + ms, 0);
const count = (result: Result) => report.filter((row) => row.result === result).length;
console.log(
	`\n[gates] ${count("passed")} passed, ${count("FAILED")} FAILED, ${count("not run")} not run, ${count("nothing to run")} nothing to run, ${count("not built")} not built, ${count("CI only")} CI only, in ${seconds(total)}`,
);
if (!full && !asked) {
	const left = GATES.filter((gate) => !gate.narrowed && !skipped.has(gate.id)).map((gate) => gate.id);
	console.log(`[gates] only with --full: ${left.join(", ")}`);
}
if (count("FAILED") + count("not run") > 0) console.log("[gates] rerun what failed or didn't run: pnpm gates --failed");
// A test that keeps passing only on its retry is a real problem the retry hides (testing.md, "Retries").
for (const [id, names] of flaky) {
	console.log(`[gates] ${id}: ${names.length} test${names.length === 1 ? "" : "s"} passed only on the retry (flaky):`);
	for (const name of names) console.log(`  ${name}`);
}

mkdirSync(path.dirname(LAST), { recursive: true });
writeFileSync(
	LAST,
	`${JSON.stringify({ at: new Date().toISOString(), full, changed: changes.files.length, rows: report, flaky: Object.fromEntries(flaky) }, null, "\t")}\n`,
);
process.exit(count("FAILED") + count("not run") > 0 ? 1 : 0);
