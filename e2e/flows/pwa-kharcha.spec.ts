/**
 * Kharcha keeps an expense added offline (decision 0474), on the production build with service
 * workers allowed (the suite blocks them): kept on the device through a reload served by the
 * worker, then sent once when the network is back.
 */
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, hydrated, test } from "../support/fixtures.ts";
import { controlled, LOCALES, localized, offline } from "../support/offline.ts";

test.use({ serviceWorkers: "allow" });

/**
 * Opens the page again once the section's worker controls it, and waits for it to hydrate: the first
 * visit came before the worker, so this one is the visit the worker saves.
 */
async function savedByWorker(page: Page): Promise<void> {
	await controlled(page);
	await page.reload({ waitUntil: "networkidle" });
	await hydrated(page);
}

test.describe("Kharcha keeps an expense added offline (decision 0474)", () => {
	test.beforeEach(async ({ harness }) => {
		await harness.resetRateLimits();
	});

	/** The words the test clicks and reads, from the language's messages file. */
	const words = (locale: (typeof LOCALES)[number]) => JSON.parse(readFileSync(`messages/${locale}.json`, "utf8"));

	for (const locale of LOCALES) {
		test(`an expense added offline survives a reload and is sent once the network is back (${locale})`, async ({
			page,
			context,
			guard,
		}) => {
			// A page opened offline counts itself online (Query's onlineManager starts so): its first try to
			// send the kept expense fails, and that failure with `navigator.onLine` false marks it offline.
			guard.allow(/net::ERR_INTERNET_DISCONNECTED/);
			const say = words(locale);
			const scope = localized(locale, "/app/kharcha");
			const title = `Offline lunch ${locale}`;
			await page.goto(scope, { waitUntil: "networkidle" });
			await page.getByTestId("kharcha-try").click();
			await expect(page).toHaveURL(new RegExp(`${scope}/home$`));
			await page.getByTestId("kharcha-onboarding").getByRole("button", { name: say.kharcha_onboarding_skip }).click();
			await savedByWorker(page);

			const card = page.getByTestId("kharcha-outbox");
			await offline(context, async () => {
				await page.getByTestId("kharcha-new").click();
				await page.getByTestId("kharcha-create-expense").click();
				const dialog = page.getByTestId("kharcha-expense-dialog");
				await dialog.getByRole("textbox", { name: say.kharcha_field_amount }).fill("450");
				await dialog.getByRole("textbox", { name: say.kharcha_field_title }).fill(title);
				await dialog.getByRole("button", { name: say.kharcha_expense_add }).click();
				await expect(dialog).toBeHidden();
				// Waiting for the network, and kept on this device.
				await expect(card.getByTestId("kharcha-outbox-item")).toContainText(title);

				// Gone from memory with the page, still kept: the reloaded page lists it, now with Discard.
				const again = await page.reload({ waitUntil: "load" });
				expect(again?.fromServiceWorker()).toBe(true);
				const item = card.getByTestId("kharcha-outbox-item");
				await expect(item).toContainText(title);
				await expect(item.getByRole("button", { name: say.crud_write_discard })).toBeVisible();
			});

			// Online again: the page sends it, and it lands once.
			await expect(card).toBeHidden({ timeout: 15_000 });
			await page.goto(`${scope}/spend`, { waitUntil: "networkidle" });
			await expect(page.getByTestId("kharcha-spend-row").filter({ hasText: title })).toHaveCount(1);
		});
	}
});
