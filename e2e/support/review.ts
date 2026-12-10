/**
 * The browser review of one page load (docs/guides/testing.md): status, horizontal
 * overflow, layout shift, axe, a skip link to <main>; console and CSP problems are
 * failed by the guard fixture.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { startAudit } from "./audit.ts";
import { expect } from "./fixtures.ts";

/** WCAG 2.2 AA plus axe's best practices. */
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const MAX_CLS = 0.01;
/**
 * The most database queries a page's server render may send before its head goes out (Task 124),
 * unless QUERY_BUDGETS (pages.ts) gives the page its own. The server counts them in the
 * `Server-Timing` header's `db` line (src/server/http/request-scope.ts).
 */
export const MAX_PAGE_QUERIES = 15;

/** The database queries the server's `Server-Timing` header says the page's render sent (0 when none). */
export const pageQueries = (serverTiming: string | undefined): number =>
	Number(/(?:^|,\s*)db;desc="(\d+) queries"/.exec(serverTiming ?? "")?.[1] ?? 0);
/** How long a live page is given after its load (it never reaches network idle). */
const LIVE_SETTLE_MS = 1_500;

/** Where Start's server functions are called (`/_serverFn/<id>`). */
const SERVER_FN = "/_serverFn/";

let functionNames: Map<string, string> | undefined;
/**
 * A production build calls a server function by a hash; the build's server code pairs each hash
 * with the function's name (`createServerRpc({ id, name, filename })`). Read once per worker.
 */
const nameOf = (id: string) => {
	if (!functionNames) {
		functionNames = new Map();
		const dir = path.join(process.cwd(), ".output/server/_ssr");
		for (const file of existsSync(dir) ? readdirSync(dir) : []) {
			const code = readFileSync(path.join(dir, file), "utf8");
			for (const match of code.matchAll(/id: "([0-9a-f]+)",\s*name: "(\w+)"/g)) {
				if (match[1] && match[2]) functionNames.set(match[1], match[2]);
			}
		}
	}
	return functionNames.get(id);
};

/**
 * Watches the server functions the page calls from now on, by name (`GET getThing`). With
 * `nextDocument`, only those of the next document the page commits: a page still loaded (the review's
 * warm-up, past its load but not yet idle) can still make its idle calls, which aren't the next load's.
 */
export function watchServerFunctions(page: Page, { nextDocument = false } = {}) {
	const calls: string[] = [];
	let armed = !nextDocument;
	page.on("framenavigated", (frame) => {
		if (frame === page.mainFrame()) armed = true;
	});
	page.on("request", (request) => {
		if (!armed) return;
		const url = new URL(request.url());
		if (!url.pathname.startsWith(SERVER_FN)) return;
		const id = url.pathname.slice(SERVER_FN.length).split("/")[0] ?? "";
		calls.push(`${request.method()} ${nameOf(id) ?? id.slice(0, 16)}`);
	});
	return calls;
}

// learn:start review
export async function reviewPage(
	page: Page,
	url: string,
	{
		status = 200,
		live = false,
		asks,
		queries = MAX_PAGE_QUERIES,
	}: { status?: number; live?: boolean; asks?: string; queries?: number } = {},
) {
	// Warm-up load: the measured load then has the fonts in the HTTP cache, as on an idle machine where
	// the preloaded fonts arrive before first paint. Cold, on a busy CPU, the fallback faces paint first
	// and the swap shifts text, so CLS would depend on how loaded the machine is (decision 0121).
	await page.goto(url, { waitUntil: "load" });
	// A live page (Chaal's TV, Task 82) keeps a stream open, so the network is never idle: the load,
	// then a quiet moment for hydration and the lazy parts.
	// Off unless AUDIT_DIR is set (Part 9 Task 98): what the measured load asks the server for, and the page's layout.
	const audit = startAudit(page);
	const calls = watchServerFunctions(page, { nextDocument: true });
	const response = await page.goto(url, { waitUntil: live ? "load" : "networkidle" });
	if (live) await page.waitForTimeout(LIVE_SETTLE_MS);
	expect(response?.status(), `HTTP status of ${url}`).toBe(status);
	// The first load asks for nothing (decision 0306): the server rendered the page with its
	// data, so nothing more is asked between the navigation and idle. A page that must says why (`asks`).
	if (!asks) expect.soft(calls, "server functions called by the first load").toEqual([]);
	// Its server render stays within its query budget: a loader that reads row by row fails here.
	const sent = pageQueries(response?.headers()["server-timing"]);
	expect.soft(sent, `database queries of the server render (budget ${queries})`).toBeLessThanOrEqual(queries);
	// Fonts settle and hydration finishes before measuring.
	await page.evaluate(async () => {
		await document.fonts.ready;
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	});

	const overflow = await page.evaluate(() => {
		const width = document.documentElement.clientWidth;
		if (document.documentElement.scrollWidth <= width) return [];
		const name = (element: Element) =>
			`${element.tagName.toLowerCase()}.${String(element.className).split(/\s+/).slice(0, 3).join(".")}`;
		const wide = [...document.querySelectorAll("body *")].filter(
			(element) => element.getBoundingClientRect().right > width + 1,
		);
		// Named first: what can widen the page. An element inside a box that clips or scrolls sideways
		// can't, and naming the cells of a table in its own scroll box hid the one that did (CI, after
		// Task 127). The page still fails when only those are found.
		const clipped = (element: Element) => {
			for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
				if (getComputedStyle(box).overflowX !== "visible") return true;
			}
			return false;
		};
		const culprits = wide.filter((element) => !clipped(element));
		return [...culprits, ...wide.filter((element) => !culprits.includes(element))].slice(0, 5).map(name);
	});
	expect.soft(overflow, "elements wider than the viewport (horizontal scroll)").toEqual([]);

	const layout = await page.evaluate(() => window.__e2e);
	expect
		.soft(layout.cls, `cumulative layout shift ≤ ${MAX_CLS}; shifts: ${layout.shifts.join(" | ")}`)
		.toBeLessThanOrEqual(MAX_CLS);

	// Legacy mode: axe runs in the page and asks its frames itself. The default mode opens a blank page
	// for every run to put the frames' results together, which took as long as the rules did
	// (0.3 to 0.6 s a check against 0.15 to 0.3 s; the same rules and the same results, decision 0296).
	const axe = await new AxeBuilder({ page }).withTags(AXE_TAGS).setLegacyMode(true).analyze();
	const violations = axe.violations.map(
		(violation) =>
			`${violation.id} (${violation.impact}): ${violation.nodes
				.map((node) => node.target.join(" "))
				.slice(0, 5)
				.join(", ")}`,
	);
	expect.soft(violations, "axe violations").toEqual([]);

	await audit?.finish({ queries: sent });

	// Keyboard: the first tab stop is a skip link whose target is the page's <main>.
	// After axe, so the focused (now visible) link can't affect the checks above.
	await page.keyboard.press("Tab");
	const skipLink = await page.evaluate(() => {
		const link = document.activeElement;
		if (!(link instanceof HTMLAnchorElement) || !link.hash) return `first tab stop is <${link?.tagName.toLowerCase()}>`;
		const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
		return target?.tagName === "MAIN"
			? null
			: `${link.hash} is ${target ? `<${target.tagName.toLowerCase()}>` : "missing"}`;
	});
	expect.soft(skipLink, "skip link to the page's <main>").toBeNull();
}
// learn:end review
