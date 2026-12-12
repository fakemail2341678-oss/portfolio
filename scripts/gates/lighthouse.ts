/**
 * G32: Lighthouse CI (`@lhci/cli`, Lighthouse 13) against the e2e harness's production build, as a
 * phone and as a desktop, in English and Nepali (decision 0403). The pages go through an HTTP/2 proxy
 * with brotli (lighthouse-proxy.ts), as the hosts serve them. Every page must score accessibility
 * 100, SEO 100 and best practices ≥ 95; performance has a floor per page and device in PAGES, set
 * just under what was measured. A noindex page (sign-in, a published form) is measured without the
 * `is-crawlable` audit: its noindex is meant, and SEO checks the rest.
 *
 *   node scripts/gates/lighthouse.ts    # the harness must be up (`pnpm gates --only=G32` starts it)
 *   LHCI_RUNS=3 …                       # runs per page and device (default 1, 3 in CI; the best run counts)
 *   LHCI_PAGES=/,/apps …                # only these pages (English paths), both languages
 *
 * The phone's CPU slowdown is calibrated to the machine (decision 0413). Lighthouse slows the host's
 * CPU by a fixed factor, so a slower host simulates a slower phone: on CI's shared 4-core runner the
 * same pages lost up to 25 points. A first run (which also warms Chrome and the server) reads the
 * host's `benchmarkIndex`, and the phone runs use 4× scaled by it against the machine the floors were
 * measured on (REFERENCE_BENCHMARK), as Lighthouse's throttling guide advises.
 *
 * Reports (HTML and JSON, one per page and device) land in .data/gates/lighthouse/reports.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { E2E } from "../../e2e/harness/config.ts";
import { marqueeFixturePath } from "../../e2e/harness/tmdb.ts"; // @marquee
import { startProxy } from "./lighthouse-proxy.ts";

const DIR = path.resolve(".data/gates/lighthouse");
const PROXY_PORT = 3443;
const ORIGIN = `https://localhost:${PROXY_PORT}`;
const CLI = createRequire(import.meta.url).resolve("@lhci/cli/src/cli.js");
// CI's runner is shared, so a run there can be slow for reasons of its own: the best of three counts.
const RUNS = Number(process.env.LHCI_RUNS || (process.env.CI ? 3 : 1));
/**
 * The owner's laptop's `benchmarkIndex` when the floors were measured: the median of the 36 runs of
 * 2026-12-06 (2,250–3,480; 0403's floors held there). The phone's 4× is scaled by a host's index against it.
 */
const REFERENCE_BENCHMARK = 3000;
/**
 * Points taken off every phone performance floor in CI (decision 0416). A private repository's runner
 * has 2 vCPU, and the calibration above still left phone scores 2–3 points under floors that the
 * public repository's 4-vCPU runner met. Desktop floors and local runs stay as measured.
 */
const CI_MOBILE_MARGIN = process.env.CI ? 5 : 0;
/** Lighthouse's phone slowdown on the reference machine. */
const PHONE_SLOWDOWN = 4;
const DEVICES = ["mobile", "desktop"] as const;
type Device = (typeof DEVICES)[number];

/**
 * A page: its English path, whether it is indexed, its performance floor (0–100) per device, and the
 * audits left out on it because the harness, not the page, fails them (`harnessOnly`).
 */
type Page = { path: string; indexed: boolean; performance: Record<Device, number>; harnessOnly?: string[] };

// marquee:start
/**
 * A Marquee title shows TMDB's images, which the harness stands in for over plain HTTP on 127.0.0.1
 * with one 2:3 placeholder: Chrome warns of mixed content on the logos (the title's and its providers'),
 * and the square logo slots draw the placeholder out of shape. Live, the images are https and the
 * provider logos square.
 */
const TMDB_STAND_IN = ["is-on-https", "inspector-issues", "image-aspect-ratio"];
// marquee:end

/** The pages measured, each also under `/ne`. Each floor is the lowest of decision 0403's runs (both
 * languages, three runs each) less about five points; Marquee's phone floor is its hero image (0245),
 * measured again after its rails were deferred (0435). The about page, a journal post and a Marquee
 * title joined from three runs each on 2026-12-12 (decision 0499). */
const PAGES: Page[] = [
	{ path: "/", indexed: true, performance: { mobile: 90, desktop: 95 } }, // @portfolio
	{ path: "/work/taskline", indexed: true, performance: { mobile: 90, desktop: 95 } }, // @portfolio
	{ path: "/about", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @portfolio
	{ path: "/journal/<post>", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @portfolio
	{ path: "/apps", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @apps
	{ path: "/f/<form>", indexed: false, performance: { mobile: 95, desktop: 95 } }, // @apps
	{ path: "/app/taskline", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @taskline
	{ path: "/app/marquee", indexed: true, performance: { mobile: 75, desktop: 90 } }, // @marquee
	{ path: "/app/marquee/<movie>", indexed: true, performance: { mobile: 70, desktop: 90 }, harnessOnly: TMDB_STAND_IN }, // @marquee
	{ path: "/app/chaal", indexed: true, performance: { mobile: 90, desktop: 95 } }, // @chaal
	{ path: "/app/kharcha", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @kharcha
	{ path: "/login", indexed: false, performance: { mobile: 90, desktop: 95 } },
];

// apps:start
/** The member's published review form (the harness makes it on first ask), for `/f/<form>`. */
async function formSlug(): Promise<string> {
	const response = await fetch(`${E2E.harnessURL}/e2e/form?email=${encodeURIComponent(E2E.users.member.email)}`);
	const row = (await response.json()) as { slug?: string };
	if (!row.slug) throw new Error("the harness made no review form");
	return row.slug;
}
// apps:end

const only = process.env.LHCI_PAGES?.split(",");
const pages = PAGES.filter((page) => !only || only.includes(page.path));

// portfolio:start
/** A published post the sitemap lists (the e2e database seeds them), for `/journal/<post>`. */
async function journalPost(): Promise<string> {
	const xml = await (await fetch(`${E2E.baseURL}/sitemap.xml`)).text();
	const post = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
		.map((match) => new URL(match[1] ?? "", E2E.baseURL).pathname)
		.find((pathname) => /^\/journal\/[^/]+$/.test(pathname));
	if (!post) throw new Error("the sitemap lists no journal post");
	return post;
}
// portfolio:end

/** The pages whose path is a row of the e2e database or a recorded TMDB title. */
const placeholders: Record<string, () => Promise<string>> = {
	"/f/<form>": async () => `/f/${await formSlug()}`, // @apps
	"/journal/<post>": journalPost, // @portfolio
	"/app/marquee/<movie>": async () => marqueeFixturePath("movie"), // @marquee
};

/**
 * Where a path is served, after its redirects: Lighthouse opens the page itself, not a redirect to it
 * (`/ne` is served at `/ne/`, 0494). The request also warms the server's caches and the database.
 */
const served = async (pathname: string) => new URL((await fetch(`${E2E.baseURL}${pathname}`)).url).pathname;
const pagePaths = new Map<Page, string[]>();
for (const page of pages) {
	const english = (await placeholders[page.path]?.()) ?? page.path;
	pagePaths.set(page, [await served(english), await served(english === "/" ? "/ne" : `/ne${english}`)]);
}
/** A page's English and Nepali paths. */
const paths = (page: Page) => pagePaths.get(page) ?? [];
/** The URL Lighthouse opens: the device in the query, so the runs of one page stay apart (lhci groups by URL). */
const url = (pathname: string, device: Device) => `${ORIGIN}${pathname}?lhci=${device}`;
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Runs the lhci CLI with Node itself (no Windows command shim to mangle the arguments). */
function lhci(args: string[], cwd = DIR): Promise<number> {
	return new Promise((resolve) => {
		// Not spawnSync: the proxy lives in this process and must keep answering while Lighthouse runs.
		const child = spawn(process.execPath, [CLI, ...args], { cwd, stdio: "inherit" });
		child.on("close", (code) => resolve(code ?? 1));
	});
}

// learn:start calibrate
/**
 * The phone's CPU slowdown for this machine: one desktop run of the sign-in page, kept out of the
 * results, reads the host's `benchmarkIndex`; 4× is scaled by it against REFERENCE_BENCHMARK (between 1× and 8×).
 */
async function phoneSlowdown(): Promise<number> {
	const dir = `${DIR}/calibrate`;
	mkdirSync(dir, { recursive: true });
	const config = `${dir}/collect.json`;
	const settings = { chromeFlags: "--ignore-certificate-errors", preset: "desktop" };
	writeFileSync(
		config,
		JSON.stringify({ ci: { collect: { url: [url("/login", "desktop")], numberOfRuns: 1, settings } } }, null, "\t"),
	);
	if ((await lhci(["collect", `--config=${config}`], dir)) !== 0) throw new Error("the calibration run failed");
	const reports = readdirSync(`${dir}/.lighthouseci`).filter((name) => /^lhr-.*\.json$/.test(name));
	const lhr = JSON.parse(readFileSync(`${dir}/.lighthouseci/${reports[0]}`, "utf8")) as {
		environment: { benchmarkIndex: number };
	};
	const benchmark = lhr.environment.benchmarkIndex;
	const slowdown = Math.min(8, Math.max(1, Math.round((PHONE_SLOWDOWN * benchmark * 10) / REFERENCE_BENCHMARK) / 10));
	console.log(
		`[lighthouse] this machine's benchmarkIndex is ${Math.round(benchmark)}: the phone runs at ${slowdown}× CPU`,
	);
	return slowdown;
}
// learn:end calibrate

// learn:start collect
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
const proxy = await startProxy({
	origin: E2E.baseURL,
	port: PROXY_PORT,
	dir: path.resolve(".data/gates/lighthouse-cert"),
});
const slowdown = await phoneSlowdown();
let collected = 0;
/** The audits a page is scored without: a noindex page's `is-crawlable`, and what only the harness fails. */
const skipped = (page: Page) => [...(page.indexed ? [] : ["is-crawlable"]), ...(page.harnessOnly ?? [])];
// One lhci collect per set of skipped audits and device: the settings are per collect.
const groups = new Map<string, Page[]>();
for (const page of pages) {
	const key = skipped(page).join(",");
	groups.set(key, [...(groups.get(key) ?? []), page]);
}
for (const [group, members] of groups) {
	for (const device of DEVICES) {
		const urls = members.flatMap((page) => paths(page).map((p) => url(p, device)));
		const config = `${DIR}/collect-${collected}-${device}.json`;
		const skipAudits = group ? group.split(",") : [];
		const settings = {
			chromeFlags: "--ignore-certificate-errors",
			// Lighthouse merges a partial `throttling` with its phone defaults (Slow 4G stays).
			...(device === "desktop" ? { preset: "desktop" } : { throttling: { cpuSlowdownMultiplier: slowdown } }),
			...(skipAudits.length ? { skipAudits } : {}),
		};
		writeFileSync(config, JSON.stringify({ ci: { collect: { url: urls, numberOfRuns: RUNS, settings } } }, null, "\t"));
		const status = await lhci(["collect", `--config=${config}`, ...(collected > 0 ? ["--additive"] : [])]);
		if (status !== 0) {
			proxy.close();
			console.error(`[lighthouse] lhci collect failed (${path.basename(config)})`);
			process.exit(1);
		}
		collected += 1;
	}
}
proxy.close();

const assertMatrix = pages.flatMap((page) =>
	paths(page).flatMap((pathname) =>
		DEVICES.map((device) => ({
			matchingUrlPattern: `^${literal(url(pathname, device))}$`,
			assertions: {
				"categories:accessibility": ["error", { minScore: 1 }],
				"categories:seo": ["error", { minScore: 1 }],
				"categories:best-practices": ["error", { minScore: 0.95 }],
				"categories:performance": [
					"error",
					{ minScore: (page.performance[device] - (device === "mobile" ? CI_MOBILE_MARGIN : 0)) / 100 },
				],
			},
		})),
	),
);
const assertConfig = `${DIR}/assert.json`;
writeFileSync(assertConfig, JSON.stringify({ ci: { assert: { assertMatrix } } }, null, "\t"));
await lhci(["upload", "--target=filesystem", `--outputDir=${DIR}/reports`]);
const status = await lhci(["assert", `--config=${assertConfig}`]);
console.log(`[lighthouse] reports: ${path.relative(process.cwd(), `${DIR}/reports`)}`);
process.exit(status);
// learn:end collect
