/**
 * G41 (decision 0408): a first visit on slow 3G (Chrome DevTools' preset: 400 ms of latency,
 * about 50 kB/s). The server's HTML is the first paint, with the content, before any script
 * has run; the page hydrates later and then works as usual.
 */
import type { Page } from "@playwright/test";
import { expect, signedIn, test } from "../support/fixtures.ts";

const slow3g = async (page: Page) => {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send("Network.enable");
	await cdp.send("Network.emulateNetworkConditions", {
		offline: false,
		latency: 400,
		downloadThroughput: (500 * 1024 * 0.8) / 8,
		uploadThroughput: (500 * 1024 * 0.8) / 8,
	});
};

const notHydrated = (page: Page) => page.locator("html[data-hydrated]");

test.describe("slow 3G", () => {
	test.setTimeout(180_000);

	test("the portfolio's home paints its content from the server, then hydrates", async ({ page }) => {
		await slow3g(page);
		await page.goto("/", { waitUntil: "commit" });
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
		await expect(notHydrated(page)).toHaveCount(0);
		await expect(notHydrated(page)).toHaveCount(1, { timeout: 150_000 });
	});

	test.describe("signed in", () => {
		test.use(signedIn("admin"));

		test("a list paints its rows from the server, and its search works once hydrated", async ({ page }) => {
			await slow3g(page);
			await page.goto("/admin/test-crud", { waitUntil: "commit" });
			const rows = page.locator("tr[data-row-id]");
			await expect(rows.first()).toBeVisible({ timeout: 30_000 });
			await expect(notHydrated(page)).toHaveCount(0);
			await expect(notHydrated(page)).toHaveCount(1, { timeout: 150_000 });
			const first = (await rows.first().getByRole("link").first().textContent()) ?? "";
			await page.getByRole("searchbox").fill(first);
			await expect(page).toHaveURL(/[?&]q=/, { timeout: 30_000 });
			await expect(page.getByRole("link", { name: first, exact: true })).toBeVisible({ timeout: 30_000 });
		});
	});
});
