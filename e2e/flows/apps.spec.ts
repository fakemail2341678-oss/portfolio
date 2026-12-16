/**
 * The showcase apps (decisions 0185–0187): a guest reaches no account or admin page.
 * Keeping a guest's work on signing up or in (the emailed link, two-factor and the
 * claim cookie) is checked on Taskline's sandbox, in e2e/flows/taskline.spec.ts.
 */
import type { Page } from "@playwright/test";
import { expect, RESOURCE_STATUS, test } from "../support/fixtures.ts";

/** Opens a page and waits until it's hydrated (no requests in flight). */
const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });

test.beforeEach(async ({ harness }) => {
	await harness.resetRateLimits();
});

test("a guest can't enter the admin area or change an account", async ({ page, guard }) => {
	await open(page, "/apps/notes");
	await page.getByTestId("try-app").click();
	await expect(page.getByRole("heading", { level: 1, name: "Your notes" })).toBeVisible();
	await expect(page.getByTestId("guest-banner")).toBeVisible();
	await open(page, "/admin");
	await expect(page).toHaveURL(/\/login\?redirect=/);
	// No account pages for a guest.
	await open(page, "/account");
	await expect(page).toHaveURL(/\/upgrade\?redirect=/);
	await expect(page.getByRole("heading", { level: 1, name: "Keep what you made" })).toBeVisible();
	// Better Auth refuses account changes from a guest session.
	guard.allow(RESOURCE_STATUS(403));
	const refused = await page.evaluate(async () => {
		const response = await fetch("/api/auth/change-email", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ newEmail: "someone@example.com" }),
		});
		return { status: response.status, body: await response.text() };
	});
	expect(refused.status).toBe(403);
	expect(refused.body).toContain("GUEST_ACCOUNT");
});

// taskline:start
test("a guest started in the apps gets Taskline's sandbox from its Home (decision 0391)", async ({ page }) => {
	await open(page, "/apps/notes");
	await page.getByTestId("try-app").click();
	await expect(page.getByTestId("guest-banner")).toBeVisible();
	// The sandbox goes only to guests started from Taskline: Home offers it, with no team to ask.
	await open(page, "/app/taskline");
	await expect(page.getByTestId("taskline-home-empty")).toContainText("Try the sandbox");
	await page.getByTestId("start-sandbox").click();
	await expect(page).toHaveURL(/\/app\/taskline\/sandbox\/projects$/);
	await expect(page.getByText("Website relaunch").first()).toBeVisible();
});
// taskline:end

test("a product opened from the gallery is a new document, with the product's own policy (decision 0507)", async ({
	page,
}) => {
	const products: ReadonlyArray<string> = [
		"taskline", // @taskline
		"marquee", // @marquee
		"chaal", // @chaal
		"kharcha", // @kharcha
	];
	for (const product of products) {
		await open(page, "/apps");
		const loaded = page.waitForResponse(
			(response) => response.request().isNavigationRequest() && new URL(response.url()).pathname === `/app/${product}`,
		);
		await page.getByTestId(`apps-product-${product}`).click();
		expect((await loaded).headers()["content-security-policy"], product).toBeTruthy();
		await expect(page).toHaveURL(new RegExp(`/app/${product}`));
		await page.waitForLoadState("networkidle");
	}
});

test("the gallery lists the products at their own addresses, and the keys reach every app (Task 111a)", async ({
	page,
}) => {
	await open(page, "/apps");
	// The old addresses are gone (decision 0322): the products are linked, never redirected to.
	await expect(page.getByTestId("apps-product-taskline")).toHaveAttribute("href", "/app/taskline"); // @taskline
	await expect(page.getByTestId("apps-product-kharcha")).toHaveAttribute("href", "/app/kharcha"); // @kharcha
	await expect(page.getByTestId("apps-product-marquee")).toHaveAttribute("href", "/app/marquee"); // @marquee
	await expect(page.getByTestId("apps-product-chaal")).toHaveAttribute("href", "/app/chaal"); // @chaal
	await page.getByTestId("app-switcher").click();
	await expect(page.getByRole("menuitem", { name: /Notes/ })).toBeVisible();
	await page.keyboard.press("Escape");
	// Until it has closed, the menu holds the focus and reads letters as type-ahead.
	await expect(page.getByRole("menu")).toBeHidden();

	// G then an app's letter opens it; C starts a new one where the app has a list.
	await page.keyboard.press("g");
	await page.keyboard.press("l");
	await expect(page).toHaveURL(/\/apps\/links$/);
	await page.getByTestId("try-app").click();
	await expect(page.getByTestId("links-new")).toBeVisible();
	await page.keyboard.press("c");
	await expect(page.getByRole("dialog")).toBeVisible();
});
