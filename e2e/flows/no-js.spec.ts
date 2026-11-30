/**
 * Without JavaScript. Lists work before (or without) it: search is a GET form and pagination is
 * plain links (the URL is the state). And every reviewed page's server HTML holds its content: its
 * heading and its rows, not skeletons or a pending screen (PLAN Task 106, decision 0306), and every
 * search on it is a named field in a GET form, so it works before and without JavaScript (Task 106a,
 * decision 0307).
 */
import { expect, RESOURCE_STATUS, signedIn, test } from "../support/fixtures.ts";
import { pageName, REVIEWED_PAGES, SERVER_HTML_PLACEHOLDERS } from "../support/pages.ts";
import { resolvePath } from "../support/resolve-path.ts";

test.use({ javaScriptEnabled: false });

/**
 * What stands in for content until the browser fetches it: the kit's skeletons and pending screens.
 * A chart's drawing (`data-drawing`) is not: its numbers are in the server's HTML, as a table.
 */
const PLACEHOLDERS =
	'main [data-slot="skeleton"]:not([data-drawing]):visible, main[aria-busy="true"], main [aria-busy="true"]:visible';

test.describe("server HTML", () => {
	// One page a test, each on its own: they spread over the workers like the review's.
	test.describe.configure({ mode: "parallel" });
	for (const reviewed of REVIEWED_PAGES) {
		const name = pageName(reviewed);
		test.describe(name, () => {
			if (reviewed.as) test.use(signedIn(reviewed.as));
			test("holds the page's content", async ({ page, harness, guard }) => {
				if (reviewed.status) guard.allow(RESOURCE_STATUS(reviewed.status));
				const path = await resolvePath(reviewed, harness);
				const response = await page.goto(path);
				expect(response?.status(), `HTTP status of ${path}`).toBe(reviewed.status ?? 200);
				await expect(page.locator("h1").first(), "the page's heading").toBeAttached();
				if (!SERVER_HTML_PLACEHOLDERS[name])
					await expect(page.locator(PLACEHOLDERS), "placeholders in the server's HTML").toHaveCount(0);
				const searchBoxes = await page.locator('main input[type="search"]').count();
				await expect(
					page.locator('main form[method="get"] input[type="search"][name]'),
					"search boxes that are a named field of a GET form",
				).toHaveCount(searchBoxes);
				await expect(
					page.locator('main search:not(:has(form[method="get"]))'),
					"filter bars with no GET form",
				).toHaveCount(0);
			});
		});
	}
});

test("public list: search and page through without JavaScript", async ({ page }) => {
	await page.goto("/dev/test-crud");
	await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible();

	await page.getByRole("link", { name: "Next" }).click();
	await expect(page).toHaveURL(/[?&]page=2\b/);
	await expect(page.getByText(/^Page 2 of \d+$/)).toBeVisible();

	await page.getByRole("searchbox").fill("momo");
	await page.getByRole("searchbox").press("Enter");
	await expect(page).toHaveURL(/[?&]q=momo\b/);
	await expect(page.getByText(/results for “momo”/)).toBeVisible();
	await expect(page.getByRole("heading", { name: /Momo masterclass/ }).first()).toBeVisible();
});

test("feed: read on and back without JavaScript", async ({ page }) => {
	await page.goto("/dev/examples/feed");
	const rows = page.getByRole("list", { name: "Events, newest first" }).getByRole("listitem");
	await expect(rows).toHaveCount(25);
	await expect(rows.first()).toContainText("#1000");
	await page.getByRole("link", { name: "More" }).click();
	await expect(page).toHaveURL(/[?&]after=[\w-]+/);
	await expect(rows).toHaveCount(25);
	await expect(rows.first()).toContainText("#975");
	await page.getByRole("link", { name: "Back to the newest" }).click();
	await expect(rows.first()).toContainText("#1000");

	await page.getByRole("searchbox").fill("rolled back");
	await page.getByRole("searchbox").press("Enter");
	await expect(page).toHaveURL(/[?&]q=rolled/);
	for (const row of await rows.all()) await expect(row).toContainText("Rolled back");
});

test.describe("admin list", () => {
	test.use(signedIn("admin"));

	test("search and filter without JavaScript", async ({ page }) => {
		await page.goto("/admin/test-crud");
		await page.getByRole("searchbox").fill("tea");
		await page.getByRole("searchbox").press("Enter");
		await expect(page).toHaveURL(/[?&]q=tea\b/);
		const rows = page.getByTestId("test-crud-table").locator("tbody tr");
		await expect(rows.first()).toContainText(/tea/i);
		for (const row of await rows.all()) await expect(row).toContainText(/tea/i);
	});
});
