/**
 * Visual snapshots (Part 9 Task 123a, decision 0352): the first screen of a few pages the kit
 * and the portfolio draw, compared pixel for pixel with the stored image, so a change to a
 * token, a font or a shared component shows as a picture. Only `pnpm test:visual` runs them
 * (it sets VISUAL, so the `visual` project exists); `pnpm test:visual --update-snapshots`
 * stores new images after an intended change. The images are per platform (Chrome draws text
 * differently on each), so they are kept for the machine they were taken on.
 */
import type { Page } from "@playwright/test";
import { E2E } from "../harness/config.ts";
import { expect, signedIn, test } from "../support/fixtures.ts";

/** A page, its theme, and what else on it changes between runs (a selector to mask). */
type Snap = { name: string; path: string; theme: "light" | "dark"; mask?: string };

const PUBLIC: ReadonlyArray<Snap> = [
	// portfolio:start
	{ name: "portfolio-home-en-light", path: "/", theme: "light" },
	{ name: "portfolio-home-ne-dark", path: "/ne", theme: "dark" },
	// portfolio:end
	{ name: "login-en-light", path: "/login", theme: "light" },
];

const ADMIN: ReadonlyArray<Snap> = [
	// The Updated column: the seed's rows are as old as the harness's database.
	{ name: "kit-list-en-light", path: "/admin/test-crud", theme: "light", mask: "tr[data-row-id] td:nth-last-child(2)" },
	{ name: "kit-form-en-dark", path: "/admin/test-crud/new", theme: "dark" },
];

/** Opens the page in its theme and waits until it is still: fonts loaded, nothing in flight. */
async function settle(page: Page, snap: Snap) {
	await page.context().addCookies([{ name: "theme", value: snap.theme, url: E2E.baseURL }]);
	await page.emulateMedia({ colorScheme: snap.theme, reducedMotion: "reduce" });
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(snap.path, { waitUntil: "networkidle" });
	await page.evaluate(() => document.fonts.ready);
}

const shoot = async (page: Page, snap: Snap) => {
	await settle(page, snap);
	// What changes between runs by design: dates and times, and what a page marks `data-live` (a clock).
	await expect(page).toHaveScreenshot(`${snap.name}.png`, {
		animations: "disabled",
		caret: "hide",
		mask: [page.locator("time"), page.locator("[data-live]"), ...(snap.mask ? [page.locator(snap.mask)] : [])],
		maxDiffPixels: 0,
	});
};

test.describe("visual snapshots", () => {
	for (const snap of PUBLIC) test(snap.name, async ({ page }) => shoot(page, snap));
});

test.describe("visual snapshots of the admin", () => {
	test.use(signedIn("admin"));
	for (const snap of ADMIN) test(snap.name, async ({ page }) => shoot(page, snap));
});
