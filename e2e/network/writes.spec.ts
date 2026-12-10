/**
 * G41 (decision 0408): writes when the network fails them, on Test CRUD. A write the server
 * answers 5xx on every try ends "Not saved" and Discard puts the row back; Retry, once the
 * server answers, lands it; a create whose answer is lost on the way back is sent again and
 * still makes one row (its client id, `insertOnce`).
 */
import type { Page } from "@playwright/test";
import { expect, signedIn, test } from "../support/fixtures.ts";

// learn:start helpers
test.use(signedIn("admin"));

const SERVER_FN = "**/_serverFn/**";

const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });

const fillCreate = async (page: Page, title: string) => {
	await open(page, "/admin/test-crud/new");
	await page.getByLabel("Title", { exact: true }).fill(title);
};

/** A new item through the form, landed: the list filtered to it, and its row. */
const createItem = async (page: Page, title: string) => {
	await fillCreate(page, title);
	await page.getByRole("button", { name: "Create", exact: true }).click();
	await expect(page).toHaveURL(/\/admin\/test-crud$/);
	await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
	await expect(page.getByTestId("write-mark")).toHaveCount(0);
	await open(page, `/admin/test-crud?q=${encodeURIComponent(title)}`);
	return page.locator("tr", { has: page.getByRole("link", { name: title, exact: true }) });
};

const publish = async (page: Page, title: string) => {
	await page.getByRole("button", { name: `Actions for ${title}` }).click();
	await page.getByRole("menuitem", { name: "Publish", exact: true }).click();
};

/** Every write the page sends is answered 503 until the test unroutes it. */
const serverDown = (page: Page) =>
	page.route(SERVER_FN, (route) =>
		route.request().method() === "POST" ? route.fulfill({ status: 503, body: "e2e: down" }) : route.fallback(),
	);
// learn:end helpers

// learn:start down
test("a write the server answers 5xx on every try ends Not saved, and Discard puts the row back", async ({
	page,
	guard,
}) => {
	guard.allow(/status of 503/);
	const title = `E2E down ${Date.now()}`;
	const row = await createItem(page, title);
	await expect(row.getByText("Draft", { exact: true })).toBeVisible();

	await serverDown(page);
	await publish(page, title);
	// Optimistic: the change shows at once, then the tries (about 7 seconds) run out.
	await expect(row.getByText("Published", { exact: true })).toBeVisible();
	const mark = row.getByTestId("write-mark");
	await expect(mark).toHaveAttribute("data-state", "failed", { timeout: 20_000 });
	await mark.getByRole("button", { name: "Discard", exact: true }).click();
	await expect(mark).toHaveCount(0);
	await expect(row.getByText("Draft", { exact: true })).toBeVisible();

	// Nothing reached the server.
	await page.unroute(SERVER_FN);
	await open(page, `/admin/test-crud?q=${encodeURIComponent(title)}`);
	await expect(row.getByText("Draft", { exact: true })).toBeVisible();
});
// learn:end down

test("a write that failed for good lands with Retry once the server answers", async ({ page, guard }) => {
	guard.allow(/status of 503/);
	const title = `E2E retry ${Date.now()}`;
	const row = await createItem(page, title);

	await serverDown(page);
	await publish(page, title);
	const mark = row.getByTestId("write-mark");
	await expect(mark).toHaveAttribute("data-state", "failed", { timeout: 20_000 });
	await page.unroute(SERVER_FN);
	await mark.getByRole("button", { name: "Retry", exact: true }).click();
	await expect(mark).toHaveCount(0);
	await expect(page.getByText("Item published.")).toBeVisible();
	await open(page, `/admin/test-crud?q=${encodeURIComponent(title)}`);
	await expect(row.getByText("Published", { exact: true })).toBeVisible();
});

// learn:start lost
test("a create whose answer is lost is sent again and makes one row", async ({ page, guard }) => {
	guard.allow(/Failed to fetch|ERR_CONNECTION_RESET|net::/);
	const title = `E2E lost ${Date.now()}`;
	await fillCreate(page, title);
	// The first write reaches the server, which makes the row; its answer never comes back.
	let lost = 0;
	await page.route(SERVER_FN, async (route) => {
		if (route.request().method() !== "POST" || lost > 0) return route.fallback();
		lost += 1;
		await route.fetch();
		await route.abort("connectionreset");
	});
	await page.getByRole("button", { name: "Create", exact: true }).click();
	await expect(page).toHaveURL(/\/admin\/test-crud$/);
	await expect(page.getByTestId("write-mark")).toHaveCount(0, { timeout: 20_000 });
	expect(lost).toBe(1);

	await page.unroute(SERVER_FN);
	await open(page, `/admin/test-crud?q=${encodeURIComponent(title)}`);
	await expect(page.getByRole("link", { name: title, exact: true })).toHaveCount(1);
});
// learn:end lost
