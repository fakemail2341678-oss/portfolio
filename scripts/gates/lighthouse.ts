/**
 * G32: Lighthouse CI (`@lhci/cli`, Lighthouse 13) against the e2e harness's production build, as a
 * phone and as a desktop, in English and Nepali (decision 0403). The pages go through an HTTP/2 proxy
 * with brotli (lighthouse-proxy.ts), as the hosts serve them. Every page must score accessibility
 * 100, SEO 100 and best practices ≥ 95; performance has a floor per page and device in PAGES, set
 * just under what was measured. A noindex page (sign-in, a published form) is measured without the
 * `is-crawlable` audit: its noindex is meant, and SEO checks the rest.
 *
 *   node scripts/gates/lighthouse.ts    # the harness must be up (`pnpm gates --only=G32` starts it)
 *   LHCI_RUNS=3 …                       # runs per page and device (default 1; the best run counts)
 *   LHCI_PAGES=/,/apps …                # only these pages (English paths), both languages
 *
 * Reports (HTML and JSON, one per page and device) land in .data/gates/lighthouse/reports.
 */
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { E2E } from "../../e2e/harness/config.ts";
import { startProxy } from "./lighthouse-proxy.ts";

const DIR = path.resolve(".data/gates/lighthouse");
const PROXY_PORT = 3443;
const ORIGIN = `https://localhost:${PROXY_PORT}`;
const CLI = createRequire(import.meta.url).resolve("@lhci/cli/src/cli.js");
const RUNS = Number(process.env.LHCI_RUNS ?? 1);
const DEVICES = ["mobile", "desktop"] as const;
type Device = (typeof DEVICES)[number];

/** A page: its English path, whether it is indexed, and its performance floor (0–100) per device. */
type Page = { path: string; indexed: boolean; performance: Record<Device, number> };

/** The pages measured, each also under `/ne`. Each floor is the lowest of decision 0403's runs (both
 * languages, three runs each) less about five points; Marquee's phone floor is its hero image (0245). */
const PAGES: Page[] = [
	{ path: "/", indexed: true, performance: { mobile: 90, desktop: 95 } }, // @portfolio
	{ path: "/work/taskline", indexed: true, performance: { mobile: 90, desktop: 95 } }, // @portfolio
	{ path: "/apps", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @apps
	{ path: "/f/<form>", indexed: false, performance: { mobile: 95, desktop: 95 } }, // @apps
	{ path: "/app/taskline", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @taskline
	{ path: "/app/marquee", indexed: true, performance: { mobile: 65, desktop: 90 } }, // @marquee
	{ path: "/app/chaal", indexed: true, performance: { mobile: 90, desktop: 95 } }, // @chaal
	{ path: "/app/kharcha", indexed: true, performance: { mobile: 95, desktop: 95 } }, // @kharcha
	{ path: "/login", indexed: false, performance: { mobile: 90, desktop: 95 } },
];

/** The member's published review form (the harness makes it on first ask), for `/f/<form>`. */
async function formSlug(): Promise<string> {
	const response = await fetch(`${E2E.harnessURL}/e2e/form?email=${encodeURIComponent(E2E.users.member.email)}`);
	const row = (await response.json()) as { slug?: string };
	if (!row.slug) throw new Error("the harness made no review form");
	return row.slug;
}

const only = process.env.LHCI_PAGES?.split(",");
const pages = PAGES.filter((page) => !only || only.includes(page.path));
const slug = pages.some((page) => page.path === "/f/<form>") ? await formSlug() : "";
const paths = (page: Page) => {
	const english = page.path.replace("<form>", slug);
	return [english, english === "/" ? "/ne" : `/ne${english}`];
};
/** The URL Lighthouse opens: the device in the query, so the runs of one page stay apart (lhci groups by URL). */
const url = (pathname: string, device: Device) => `${ORIGIN}${pathname}?lhci=${device}`;
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Runs the lhci CLI with Node itself (no Windows command shim to mangle the arguments). */
function lhci(args: string[]): Promise<number> {
	return new Promise((resolve) => {
		// Not spawnSync: the proxy lives in this process and must keep answering while Lighthouse runs.
		const child = spawn(process.execPath, [CLI, ...args], { cwd: DIR, stdio: "inherit" });
		child.on("close", (code) => resolve(code ?? 1));
	});
}

rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
// The first request of each page compiles nothing, but warms the server's caches and the database.
for (const page of pages) for (const pathname of paths(page)) await fetch(`${E2E.baseURL}${pathname}`);

const proxy = await startProxy({
	origin: E2E.baseURL,
	port: PROXY_PORT,
	dir: path.resolve(".data/gates/lighthouse-cert"),
});
let collected = 0;
for (const indexed of [true, false]) {
	for (const device of DEVICES) {
		const urls = pages
			.filter((page) => page.indexed === indexed)
			.flatMap((page) => paths(page).map((p) => url(p, device)));
		if (urls.length === 0) continue;
		const config = `${DIR}/collect-${indexed ? "indexed" : "noindex"}-${device}.json`;
		const settings = {
			chromeFlags: "--ignore-certificate-errors",
			...(device === "desktop" ? { preset: "desktop" } : {}),
			...(indexed ? {} : { skipAudits: ["is-crawlable"] }),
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
				"categories:performance": ["error", { minScore: page.performance[device] / 100 }],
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
