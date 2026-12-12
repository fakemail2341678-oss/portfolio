/**
 * /apps offline (decisions 0470 and 0471), on the production build with service workers allowed
 * (the suite blocks them): a page opened once reloads from the worker's copy, a page never opened
 * shows the offline page in its language, and "Try again" brings it back online.
 */
import { expect, hydrated, test } from "../support/fixtures.ts";
import { cachesOf, controlled, LOCALES, localized, offline } from "../support/offline.ts";

test.use({ serviceWorkers: "allow" });

/** The offline page's words, from messages/*.json (`error_title_offline`, `error_retry`). */
const OFFLINE = {
	en: { title: "You're offline", retry: "Try again" },
	ne: { title: "तपाईं अफलाइन हुनुहुन्छ", retry: "फेरि प्रयास गर्नुहोस्" },
} as const;

for (const locale of LOCALES) {
	test(`/apps reloads offline from the worker's copy, and a page never opened shows the offline page (${locale})`, async ({
		page,
		context,
	}) => {
		const home = localized(locale, "/apps");
		await page.goto(home, { waitUntil: "networkidle" });
		await controlled(page);
		expect((await cachesOf(page, home)).some((name) => name.includes(":files:"))).toBe(true);
		// The first visit came before the worker: open it again, through the worker, which saves it.
		await page.reload({ waitUntil: "networkidle" });
		const heading = page.getByRole("heading", { level: 1 });
		const title = (await heading.textContent()) ?? "";
		expect(title.length).toBeGreaterThan(0);

		await offline(context, async () => {
			const again = await page.reload({ waitUntil: "load" });
			expect(again?.fromServiceWorker()).toBe(true);
			await expect(heading).toHaveText(title);
			await expect(page.locator("html")).toHaveAttribute("lang", locale);

			const never = await page.goto(localized(locale, "/apps/habits"), { waitUntil: "load" });
			expect(never?.fromServiceWorker()).toBe(true);
			expect(never?.status()).toBe(200);
			await expect(page.getByRole("heading", { level: 1, name: OFFLINE[locale].title })).toBeVisible();
			await expect(page.locator("html")).toHaveAttribute("lang", locale);
		});

		// Online again, "Try again" opens the page that was asked for.
		await page.getByRole("link", { name: OFFLINE[locale].retry }).click();
		await hydrated(page);
		await expect(page).toHaveURL(new RegExp(`${localized(locale, "/apps/habits")}$`));
		await expect(page.getByRole("heading", { level: 1, name: OFFLINE[locale].title })).toHaveCount(0);
	});
}
