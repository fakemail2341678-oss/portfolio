/**
 * Route changes against their budget (Part 9 Task 124): from the click on a link to the next page's
 * heading, in the same document (a client-side navigation, never a reload), on the production build.
 * The time is the browser's own clock (`performance.now()` before the click and once the heading is
 * there), so it holds the loader's server functions, the page's chunks and its render.
 *
 * Each budget is about three times what was measured when it was set (two runs on the harness on a
 * laptop), so a slower machine passes and a route that gets several times slower fails. A new hot
 * path adds its row.
 *
 * The budgets are Chromium's: measured there, and held on every pull request (G18). Firefox and
 * WebKit (G40, nightly) run the same route changes, which must still be client-side and show their
 * page, and report the time without a budget: on CI's shared runner WebKit took 418 to 1,758 ms for
 * routes Chromium takes in about 100, so a budget there measured the runner (decision 0413).
 */
import type { Page } from "@playwright/test";
import type { E2EUser } from "../harness/config.ts";
import { expect, signedIn, test } from "../support/fixtures.ts";

/** One navigation: where it starts, the link it follows (by its href), and the most it may take. */
type RouteChange = { from: string; to: string; as?: E2EUser; budgetMs: number };

/** Measured on the harness (Task 124, two runs each): 81 to 121 ms. */
const ROUTE_CHANGES: ReadonlyArray<RouteChange> = [
	{ from: "/", to: "/work", budgetMs: 400 }, // 86, 95 @portfolio
	{ from: "/work", to: "/about", budgetMs: 400 }, // 97, 91 @portfolio
	{ from: "/admin", to: "/admin/users", as: "admin", budgetMs: 400 }, // 109, 92
	{ from: "/admin/users", to: "/admin/test-crud", as: "admin", budgetMs: 400 }, // 118, 95
	{ from: "/app/taskline/team/p/WEB/list", to: "/app/taskline/team/p/WEB/board", as: "admin", budgetMs: 400 }, // 100, 121 @taskline
	{ from: "/app/marquee", to: "/app/marquee/movies", budgetMs: 400 }, // 81, 88 @marquee
];

/** Follows the first visible link to `to` and returns the milliseconds until its page's `<h1>` shows. */
async function timeRouteChange(page: Page, to: string): Promise<number> {
	// A marker on the window: a full reload would lose it.
	await page.evaluate(() => {
		(window as Window & { __sameDocument?: boolean }).__sameDocument = true;
	});
	const link = page.locator(`a[href="${to}"]:visible`).first();
	await expect(link).toBeVisible();
	const started = await page.evaluate(() => performance.now());
	await link.click();
	await page.waitForURL((url) => url.pathname === to);
	await expect(page.locator("main h1").first()).toBeVisible();
	const ended = await page.evaluate(() => performance.now());
	expect(
		await page.evaluate(() => (window as Window & { __sameDocument?: boolean }).__sameDocument),
		"a client-side navigation, not a reload",
	).toBe(true);
	return ended - started;
}

for (const change of ROUTE_CHANGES) {
	test.describe(`${change.from} to ${change.to}`, () => {
		if (change.as) test.use(signedIn(change.as));
		test(`within ${change.budgetMs} ms`, async ({ page, browserName }) => {
			await page.goto(change.from, { waitUntil: "networkidle" });
			const ms = await timeRouteChange(page, change.to);
			test.info().annotations.push({ type: "route change", description: `${Math.round(ms)} ms (${browserName})` });
			if (browserName !== "chromium") return;
			expect(ms, `${change.from} to ${change.to} took ${Math.round(ms)} ms`).toBeLessThanOrEqual(change.budgetMs);
		});
	});
}
