/**
 * G35: load, spike and soak with k6 (decision 0404), against the e2e harness's production build and
 * never anything else. Four runs, one k6 process each (scripts/gates/k6-script.ts is what its
 * virtual users do):
 *
 *   reads   10 visitors asking for the public pages as fast as the server answers, 1 minute
 *   writes  guests writing in the products (create, then delete), 6 writes a second, 1 minute
 *   spike   0 to 50 visitors in 10 seconds, 50 for 20 seconds, back to 0
 *   soak    5 visitors and 2 writes a second for 10 minutes (CI nightly: 30), the server's memory
 *           sampled every 5 seconds; it may not grow more than SOAK_GROWTH_MB
 *
 * A run fails on any failed request or refused write, or a p95 over its budget (BUDGETS).
 *
 *   node scripts/gates/k6.ts                       the harness must be up (`pnpm gates --only=G35` starts it)
 *   node scripts/gates/k6.ts --runs=reads,spike    only these runs
 *   node scripts/gates/k6.ts --soak=30m            a longer soak (or K6_SOAK=30m, as nightly.yml sets it)
 *
 * The plans and k6's summaries land in .data/gates/k6.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { buildCache } from "../../e2e/harness/build-hash.ts";
import { E2E, E2E_PUBLIC_ENV } from "../../e2e/harness/config.ts";
import { answeredError, decodeNode, encodePayload, type WireValue } from "../../tests/utils/server-fn-wire.ts";
import { hasTool, toolPath } from "../lib/tools.ts";
import type { K6Guest, K6Plan, K6Step, K6Write } from "./k6-script.ts";

const DIR = path.resolve(".data/gates/k6");
const SCRIPT = path.resolve("scripts/gates/k6-script.ts");
const RUNS = ["reads", "writes", "spike", "soak"] as const;
type RunName = (typeof RUNS)[number];
/** What a request is: a public page, a heavy one (Marquee's rails), a guest's write. */
type Kind = "page" | "heavy" | "write";

// learn:start budgets
/**
 * Each run's p95 budget per kind, in milliseconds: about three times what decision 0404 measured
 * on the owner's laptop, so a slower machine passes and a page several times slower fails.
 */
const BUDGETS: Record<RunName, Partial<Record<Kind, number>>> = {
	reads: { page: 500, heavy: 500 }, // measured 152–166, 155–160
	writes: { write: 150 }, // 44
	spike: { page: 200, heavy: 250 }, // 59, 75
	soak: { page: 200, heavy: 250, write: 150 }, // 52, 76, 42
};

/** How much the app server's memory may grow over the soak (the median of its last minute against its second). */
const SOAK_GROWTH_MB = 150;
// learn:end budgets

/** The public pages, in turn; `heavy` has its own budget. */
const READS: K6Plan["reads"] = [
	{ path: "/api/health", heavy: false },
	{ path: "/robots.txt", heavy: false },
	{ path: "/sitemap.xml", heavy: false },
	{ path: "/", heavy: false },
	{ path: "/ne/", heavy: false },
	{ path: "/apps", heavy: false }, // @apps
	{ path: "/app/taskline", heavy: false }, // @taskline
	{ path: "/app/kharcha", heavy: false }, // @kharcha
	{ path: "/app/marquee", heavy: true }, // @marquee
	{ path: "/app/chaal", heavy: false }, // @chaal
];

/**
 * A server function by its file under src/functions and its name: its id is the hash Start gives it.
 * Only the products' writes below call it, so it is exported: a project stripped of the apps,
 * Taskline and Kharcha (CI's template rows) still compiles with it unused.
 *
 * @public
 */
export const fn = (file: string, name: string) =>
	createHash("sha256").update(`src/functions/${file}--${name}_createServerFn_handler`).digest("hex");

/**
 * A guest's call, as the app's client makes it; the answer decoded, or a thrown refusal. Exported
 * for the reason `fn` is.
 *
 * @public
 */
export async function call(cookie: string, id: string, method: "GET" | "POST", data?: WireValue): Promise<unknown> {
	const payload = encodePayload(data);
	const query = method === "GET" && data !== undefined ? `?payload=${encodeURIComponent(payload)}` : "";
	const response = await fetch(`${E2E.baseURL}/_serverFn/${id}${query}`, {
		method,
		headers: {
			"x-tsr-serverFn": "true",
			accept: "application/json",
			"sec-fetch-site": "same-origin",
			cookie,
			...(method === "POST" ? { "content-type": "application/json" } : {}),
		},
		...(method === "POST" ? { body: payload } : {}),
	});
	const decoded = decodeNode(JSON.parse(await response.text())) as { result?: unknown };
	const error = answeredError(decoded);
	if (!response.ok || error) throw new Error(`${id.slice(0, 8)} answered ${response.status} ${JSON.stringify(error)}`);
	return decoded.result;
}

/**
 * A product's write: the section a guest starts in (`guest_scope`; null: the apps), the most writes
 * one guest takes (its quota, counting what it deleted), and the steps for a guest, from what
 * `prepare` read as that guest.
 */
type WriteSpec = {
	name: string;
	scope: string | null;
	perGuest: number | null;
	steps: (cookie: string) => Promise<K6Step[]>;
};

const WRITES: WriteSpec[] = [
	// apps:start
	{
		// Notes: 500 a guest, so each write deletes its note.
		name: "notes",
		scope: null,
		perGuest: null,
		steps: async (): Promise<K6Step[]> => [
			{ fn: fn("apps/notes.ts", "createNote"), label: "create", data: { id: "$new", title: "k6 note" } },
			{ fn: fn("apps/notes.ts", "deleteNote"), label: "delete", data: { id: "$0.id" } },
		],
	},
	// apps:end
	// taskline:start
	{
		// A sandbox holds 1 000 tasks: each write purges its task.
		name: "taskline",
		scope: "taskline",
		perGuest: null,
		steps: async (cookie): Promise<K6Step[]> => {
			const nav = (await call(cookie, fn("taskline/home.ts", "getTasklineNav"), "GET")) as {
				projects: Array<{ ws: string; key: string }>;
			};
			const project = nav.projects[0];
			if (!project) throw new Error("the Taskline guest has no project");
			const { ws, key } = project;
			return [
				{
					fn: fn("taskline/tasks.ts", "createTasklineTask"),
					label: "create",
					data: { ws, key, id: "$new", title: "k6 task" },
				},
				{ fn: fn("taskline/tasks.ts", "trashTasklineTask"), label: "trash", data: { ws, ref: "$0.ref" } },
				{ fn: fn("taskline/tasks.ts", "purgeTasklineTask"), label: "purge", data: { ws, ref: "$0.ref" } },
			];
		},
	},
	// taskline:end
	// kharcha:start
	{
		// 300 expenses a guest, trashed ones counted: a guest takes 250 (its samples are the rest).
		name: "kharcha",
		scope: "kharcha",
		perGuest: 250,
		steps: async (cookie): Promise<K6Step[]> => {
			const groups = (await call(cookie, fn("kharcha/groups.ts", "listKharchaGroups"), "GET")) as Array<{
				id: string;
				currency: string;
			}>;
			const group = groups[0];
			if (!group) throw new Error("the Kharcha guest has no group");
			const expense = {
				id: "$new",
				groupId: group.id,
				title: "k6 expense",
				amountMinor: 12_50,
				currency: group.currency,
				spentOn: "$today",
			};
			return [
				{ fn: fn("kharcha/expenses.ts", "createKharchaExpense"), label: "create", data: expense },
				{ fn: fn("kharcha/expenses.ts", "deleteKharchaExpense"), label: "delete", data: { expenseId: "$0.id" } },
			];
		},
	},
	// kharcha:end
];

/** Starts a guest (in its product's section) and returns its `cookie` header. */
async function startGuest(scope: string | null): Promise<string> {
	const response = await fetch(`${E2E.baseURL}/api/auth/sign-in/anonymous`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			origin: E2E.baseURL,
			...(scope ? { cookie: `guest_scope=${scope}` } : {}),
		},
		body: "{}",
	});
	if (!response.ok) throw new Error(`starting a guest answered ${response.status}: ${await response.text()}`);
	return response.headers
		.getSetCookie()
		.map((header) => header.split(";")[0])
		.filter((pair) => !pair?.endsWith("="))
		.join("; ");
}

/** Guest sign-ins are limited per address and hour: the harness clears the count. */
const resetRateLimits = () => fetch(`${E2E.harnessURL}/e2e/reset-rate-limits`, { method: "POST" });

/** The guests a run's writes need: enough for its quota, at least three to spread the writes. */
async function prepareWrites(iterations: number): Promise<K6Write[]> {
	const writes: K6Write[] = [];
	let started = 0;
	for (const spec of WRITES) {
		const mine = Math.ceil(iterations / WRITES.length);
		const count = spec.perGuest ? Math.max(1, Math.ceil(mine / spec.perGuest)) : 3;
		const guests: K6Guest[] = [];
		for (let index = 0; index < count; index++) {
			if (started++ % 20 === 0) await resetRateLimits();
			const cookie = await startGuest(spec.scope);
			guests.push({ cookie, steps: await spec.steps(cookie) });
		}
		writes.push({ name: spec.name, perGuest: spec.perGuest, guests });
	}
	return writes;
}

/** A duration such as `10m`, `90s` or `1h`, in seconds. */
function seconds(text: string): number {
	const match = /^(\d+)(s|m|h)$/.exec(text);
	if (!match) throw new Error(`--soak takes a duration such as 10m, 90s or 1h, not "${text}"`);
	return Number(match[1]) * { s: 1, m: 60, h: 3600 }[match[2] as "s" | "m" | "h"];
}

// learn:start scenarios
/** A run's scenarios, how many writes it makes, and whether readers wait between pages. */
function scenariosOf(run: RunName, soakSeconds: number) {
	const writes = (rate: number, duration: number) => ({
		executor: "constant-arrival-rate",
		exec: "writes",
		rate,
		timeUnit: "1s",
		duration: `${duration}s`,
		preAllocatedVUs: 10,
		maxVUs: 40,
	});
	const reads = (vus: number, duration: number) => ({
		executor: "constant-vus",
		exec: "reads",
		vus,
		duration: `${duration}s`,
	});
	switch (run) {
		case "reads":
			return { think: 0, iterations: 0, scenarios: { reads: reads(10, 60) } };
		case "writes":
			return { think: 0, iterations: 6 * 60, scenarios: { writes: writes(6, 60) } };
		case "spike":
			return {
				think: 1,
				iterations: 0,
				scenarios: {
					spike: {
						executor: "ramping-vus",
						exec: "reads",
						startVUs: 0,
						stages: [
							{ duration: "10s", target: 50 },
							{ duration: "20s", target: 50 },
							{ duration: "10s", target: 0 },
						],
						gracefulRampDown: "5s",
					},
				},
			};
		case "soak":
			return {
				think: 1,
				iterations: 2 * soakSeconds,
				scenarios: { soakReads: reads(5, soakSeconds), soakWrites: writes(2, soakSeconds) },
			};
	}
}

/** The run's thresholds: no failed request, no failed check, and each kind's p95 under its budget. */
function thresholdsOf(run: RunName, withWrites: boolean): Record<string, string[]> {
	const thresholds: Record<string, string[]> = { http_req_failed: ["rate==0"], checks: ["rate==1"] };
	for (const [kind, budget] of Object.entries(BUDGETS[run])) {
		if (kind === "write" && !withWrites) continue;
		if (kind === "heavy" && !READS.some((page) => page.heavy)) continue;
		thresholds[`http_req_duration{kind:${kind}}`] = [`p(95)<${budget}`];
	}
	return thresholds;
}
// learn:end scenarios

/** The app server's resident memory in bytes (Linux: /proc; Windows: tasklist), or undefined. */
function memoryOf(pid: number): number | undefined {
	if (process.platform === "linux") {
		const status = readFileSync(`/proc/${pid}/status`, "utf8");
		const kb = /VmRSS:\s+(\d+) kB/.exec(status)?.[1];
		return kb ? Number(kb) * 1024 : undefined;
	}
	const out = spawnSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8" }).stdout;
	const kb = /"([\d.,\s]+) K"\s*$/.exec(out.trim())?.[1]?.replace(/\D/g, "");
	return kb ? Number(kb) * 1024 : undefined;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const mb = (bytes: number) => Math.round(bytes / 1024 / 1024);

/** Runs k6 on a plan; during the soak, samples the server's memory every 5 seconds. */
function runK6(planFile: string, pid: number | undefined, sample: boolean) {
	return new Promise<{ status: number; samples: Array<{ at: number; bytes: number }> }>((resolve) => {
		const samples: Array<{ at: number; bytes: number }> = [];
		const started = Date.now();
		const timer =
			sample && pid
				? setInterval(() => {
						const bytes = memoryOf(pid);
						if (bytes) samples.push({ at: (Date.now() - started) / 1000, bytes });
					}, 5000)
				: undefined;
		const child = spawn(toolPath("k6"), ["run", "--quiet", SCRIPT], {
			stdio: "inherit",
			env: { ...process.env, K6_PLAN: planFile, K6_NO_USAGE_REPORT: "true" },
		});
		child.on("exit", (code) => {
			if (timer) clearInterval(timer);
			resolve({ status: code ?? 1, samples });
		});
	});
}

type Summary = {
	metrics: Record<string, { values: Record<string, number>; thresholds?: Record<string, { ok: boolean }> }>;
};

async function main() {
	const { values } = parseArgs({
		options: {
			runs: { type: "string", default: RUNS.join(",") },
			// K6_SOAK: how nightly.yml lengthens the soak when the gates runner starts k6 (it passes no arguments).
			soak: { type: "string", default: process.env.K6_SOAK ?? "10m" },
		},
	});
	const runs = values.runs.split(",").map((name) => name.trim());
	const unknown = runs.filter((name) => !RUNS.includes(name as RunName));
	if (unknown.length > 0) throw new Error(`--runs takes ${RUNS.join(", ")}; not ${unknown.join(", ")}`);
	const soakSeconds = seconds(values.soak);
	if (!hasTool("k6")) throw new Error("k6 isn't installed: run `pnpm tools:install`");

	const run = await fetch(`${E2E.harnessURL}/e2e/run`, { signal: AbortSignal.timeout(3000) })
		.then((response) => response.json() as Promise<{ build?: string; appPid?: number | null }>)
		.catch(() => {
			throw new Error(
				`no e2e harness answers at ${E2E.harnessURL}: run \`pnpm gates --only=G35\`, or start \`node e2e/harness/server.ts\``,
			);
		});
	if (process.env.E2E_SKIP_BUILD !== "1" && run.build && run.build !== buildCache(E2E_PUBLIC_ENV).hash) {
		throw new Error(
			"the harness serves a build of older source: `pnpm gates:clean`, then start it again (or E2E_SKIP_BUILD=1)",
		);
	}
	rmSync(DIR, { recursive: true, force: true });
	mkdirSync(DIR, { recursive: true });

	const rows: string[] = [];
	let failed = false;
	for (const name of RUNS.filter((each) => runs.includes(each))) {
		const { think, iterations, scenarios } = scenariosOf(name, soakSeconds);
		const writes = iterations > 0 && WRITES.length > 0 ? await prepareWrites(iterations) : [];
		const summary = path.join(DIR, `${name}-summary.json`);
		const plan: K6Plan = {
			base: E2E.baseURL,
			today: new Date().toISOString().slice(0, 10),
			think,
			reads: READS,
			writes,
			summary,
			options: {
				scenarios: Object.fromEntries(
					Object.entries(scenarios).filter(([, scenario]) => scenario.exec === "reads" || writes.length > 0),
				),
				thresholds: thresholdsOf(name, writes.length > 0),
				summaryTrendStats: ["med", "p(95)", "max"],
			},
		};
		const planFile = path.join(DIR, `${name}-plan.json`);
		writeFileSync(planFile, JSON.stringify(plan, null, "\t"));
		console.log(`\n[k6] ${name}`);
		const { status, samples } = await runK6(planFile, run.appPid ?? undefined, name === "soak");
		const result = JSON.parse(readFileSync(summary, "utf8")) as Summary;
		failed ||= status !== 0;

		for (const kind of ["page", "heavy", "write"] as const) {
			const metric = result.metrics[`http_req_duration{kind:${kind}}`];
			if (!metric) continue;
			const ok = Object.values(metric.thresholds ?? {}).every((threshold) => threshold.ok);
			const ms = (value: number | undefined) => `${Math.round(value ?? 0)}`.padStart(7);
			rows.push(
				`${name.padEnd(8)}${kind.padEnd(7)}${ms(metric.values.med)}${ms(metric.values["p(95)"])}${ms(metric.values.max)}  ${BUDGETS[name][kind]} ms${ok ? "" : "  OVER"}`,
			);
		}
		const failedRate = result.metrics.http_req_failed?.values.rate ?? 0;
		const checks = result.metrics.checks?.values;
		const requests = result.metrics.http_reqs?.values.count ?? 0;
		rows.push(
			`${name.padEnd(8)}${requests} requests, ${(failedRate * 100).toFixed(2)}% failed, ${checks?.fails ?? 0} checks failed`,
		);

		// learn:start soak
		if (name === "soak") {
			const settled = samples.filter((each) => each.at >= 60 && each.at < 120).map((each) => each.bytes);
			const last = samples.filter((each) => each.at >= soakSeconds - 60).map((each) => each.bytes);
			if (settled.length === 0 || last.length === 0) {
				rows.push(`soak    memory not sampled (the soak is under 2 minutes, or the harness gave no pid)`);
				failed ||= soakSeconds >= 180;
			} else {
				const growth = median(last) - median(settled);
				const over = mb(growth) > SOAK_GROWTH_MB;
				failed ||= over;
				rows.push(
					`soak    memory ${mb(median(settled))} MB → ${mb(median(last))} MB (${growth >= 0 ? "+" : ""}${mb(growth)} MB, limit ${SOAK_GROWTH_MB})${over ? "  OVER" : ""}`,
				);
				writeFileSync(path.join(DIR, "soak-memory.json"), JSON.stringify(samples));
			}
		}
		// learn:end soak
	}
	console.log(
		`\n${"run".padEnd(8)}${"kind".padEnd(7)}${"med".padStart(7)}${"p95".padStart(7)}${"max".padStart(7)}  budget`,
	);
	for (const row of rows) console.log(row);
	process.exit(failed ? 1 : 0);
}

await main();
