/**
 * The write engine in the browser (decision 0304), on Test CRUD: a write made while the
 * network is down shows at once, stays "saving" without using up its tries, and lands
 * when the network is back; a delete can be taken back before it is sent.
 */
import type { Page } from "@playwright/test";
import { expect, signedIn, test } from "../support/fixtures.ts";

test.use(signedIn("admin"));

const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });

/** A new item through the form: optimistic, so the test waits until no row is marked saving. */
const createItem = async (page: Page, title: string) => {
	await open(page, "/admin/test-crud/new");
	await page.getByLabel("Title", { exact: true }).fill(title);
	await page.getByRole("button", { name: "Create", exact: true }).click();
	await expect(page).toHaveURL(/\/admin\/test-crud$/);
	// The row first (shown at once), then its mark gone: the create landed before the page loads again (0306).
	await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
	await expect(page.getByTestId("write-mark")).toHaveCount(0);
	await open(page, `/admin/test-crud?q=${encodeURIComponent(title)}`);
	return page.locator("tr", { has: page.getByRole("link", { name: title, exact: true }) });
};

const rowAction = async (page: Page, title: string, action: string) => {
	await page.getByRole("button", { name: `Actions for ${title}` }).click();
	await page.getByRole("menuitem", { name: action, exact: true }).click();
};

test("a write made with the network down shows at once, waits, and lands when the network is back", async ({
	page,
	context,
	guard,
}) => {
	// The tries made offline fail in the browser, which logs them.
	guard.allow(/ERR_INTERNET_DISCONNECTED|Failed to fetch/);
	const title = `E2E offline ${Date.now()}`;
	const row = await createItem(page, title);

	await context.setOffline(true);
	await rowAction(page, title, "Publish");
	await expect(row.getByText("Published", { exact: true })).toBeVisible();
	const mark = row.getByTestId("write-mark");
	await expect(mark).toHaveAttribute("data-state", "saving");
	// Offline time doesn't use up the tries: still saving, never "Not saved".
	await page.waitForTimeout(3000);
	await expect(mark).toHaveAttribute("data-state", "saving");

	await context.setOffline(false);
	await expect(mark).toHaveCount(0);
	await expect(page.getByText("Item published.")).toBeVisible();
	await open(page, `/admin/test-crud?q=${encodeURIComponent(title)}`);
	await expect(row.getByText("Published", { exact: true })).toBeVisible();
});

test("a delete can be undone before it is sent", async ({ page }) => {
	const title = `E2E undo ${Date.now()}`;
	const link = page.getByRole("link", { name: title, exact: true });
	await createItem(page, title);

	await rowAction(page, title, "Delete");
	await expect(link).toBeHidden();
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(link).toBeVisible();
	await open(page, `/admin/test-crud?q=${encodeURIComponent(title)}`);
	await expect(link).toBeVisible();
});
