/**
 * A small load test of the hottest public endpoints (Part 9 Task 123a, decision 0352): each is
 * asked `--requests` times by `--concurrency` callers at once, against a production server, and
 * fails when its 95th percentile is over its budget or an answer isn't 200.
 *
 *   node scripts/load-test.ts                      against the e2e harness's server (port 3100)
 *   node scripts/load-test.ts --url=https://…      against another server (never production
 *                                                  without its owner's word: this is a load)
 *   node scripts/load-test.ts --requests=400 --concurrency=20
 *
 * The budgets are for the harness on a laptop: in-memory PGlite and recorded TMDB answers, so a
 * page's time is the server's rendering and its own queries. Start the server first
 * (`node e2e/harness/server.ts`, or leave the one `pnpm test:e2e` started).
 */
import { performance } from "node:perf_hooks";
import { parseArgs } from "node:util";
import { E2E } from "../e2e/harness/config.ts";

/** An endpoint the load test asks for, and the most its 95th percentile may take. */
type LoadTarget = { path: string; p95Ms: number };

/**
 * The hottest endpoints: what uptime monitors, crawlers and first visits ask for most. Each
 * budget is about three times the p95 measured when it was set (Task 123a, two runs on the
 * harness), so a slower machine passes and a page that gets several times slower fails.
 */
const LOAD_TARGETS: ReadonlyArray<LoadTarget> = [
	{ path: "/api/health", p95Ms: 100 }, // measured 20
	{ path: "/robots.txt", p95Ms: 100 }, // 7
	{ path: "/sitemap.xml", p95Ms: 150 }, // 34
	{ path: "/", p95Ms: 300 }, // 82
	{ path: "/apps", p95Ms: 200 }, // 45 @apps
	{ path: "/app/taskline", p95Ms: 200 }, // 39 @taskline
	{ path: "/app/kharcha", p95Ms: 200 }, // 40 @kharcha
	{ path: "/app/marquee", p95Ms: 2500 }, // 423 (123a), 2,613 with every rail on the server (0332), 1,622 after Task 124 @marquee
	{ path: "/app/chaal", p95Ms: 900 }, // 79; 339 to 501 since its home's puzzle and TV boards (Task 119) @chaal
];

// learn:start run
/** The value at fraction `p` (0–1) of sorted `values`, by the nearest rank. */
export const percentile = (values: ReadonlyArray<number>, p: number): number => {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? 0;
};

/** One endpoint's run: each answer's time in milliseconds, and the statuses that weren't 200. */
async function run(base: string, path: string, requests: number, concurrency: number) {
	const times: number[] = [];
	const failures = new Map<number, number>();
	let next = 0;
	const caller = async () => {
		while (next < requests) {
			next += 1;
			const start = performance.now();
			const response = await fetch(`${base}${path}`, { headers: { "accept-language": "en" }, redirect: "manual" });
			await response.arrayBuffer();
			times.push(performance.now() - start);
			if (response.status !== 200) failures.set(response.status, (failures.get(response.status) ?? 0) + 1);
		}
	};
	// A warm-up, so the first compile of a route isn't counted.
	await fetch(`${base}${path}`).then((response) => response.arrayBuffer());
	await Promise.all(Array.from({ length: concurrency }, caller));
	return { times, failures };
}
// learn:end run

async function main() {
	const { values } = parseArgs({
		options: {
			url: { type: "string", default: E2E.baseURL },
			requests: { type: "string", default: "200" },
			concurrency: { type: "string", default: "10" },
		},
	});
	const base = values.url.replace(/\/$/, "");
	const requests = Number(values.requests);
	const concurrency = Number(values.concurrency);
	// NaN or 0 would send nothing, and an empty run's p95 of 0 passes every budget.
	if (![requests, concurrency].every((value) => Number.isInteger(value) && value > 0)) {
		process.stderr.write("--requests and --concurrency take whole numbers above 0\n");
		process.exit(1);
	}
	const health = await fetch(`${base}/api/health`).catch(() => null);
	if (!health?.ok) {
		process.stderr.write(`No server answers at ${base}. Start one: node e2e/harness/server.ts\n`);
		process.exit(1);
	}
	process.stdout.write(`${requests} requests per endpoint, ${concurrency} at once, against ${base}\n\n`);
	process.stdout.write(
		`${"endpoint".padEnd(18)}${"p50".padStart(8)}${"p95".padStart(8)}${"max".padStart(8)}  budget\n`,
	);
	let failed = false;
	for (const target of LOAD_TARGETS) {
		const { times, failures } = await run(base, target.path, requests, concurrency);
		const p95 = percentile(times, 0.95);
		const over = p95 > target.p95Ms;
		const bad = [...failures].map(([status, count]) => `${count}× ${status}`).join(", ");
		failed ||= over || failures.size > 0 || times.length === 0;
		const ms = (value: number) => `${Math.round(value)}`.padStart(8);
		process.stdout.write(
			`${target.path.padEnd(18)}${ms(percentile(times, 0.5))}${ms(p95)}${ms(Math.max(...times))}  ${target.p95Ms} ms${over ? "  OVER" : ""}${bad ? `  ${bad}` : ""}\n`,
		);
	}
	process.exit(failed ? 1 : 0);
}

if (import.meta.main) await main();
