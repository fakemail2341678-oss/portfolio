/**
 * The installable sections offline (decisions 0468 to 0472), on the production build with service
 * workers allowed (the suite blocks them, decision 0470): a page opened once reloads offline from
 * the worker's copy, a page never opened shows the offline page in its language and comes back
 * with "Try again", Chaal plays the computer with the network off, Kharcha keeps an expense added
 * offline through a reload and sends it when the network is back (0474), and every manifest passes
 * Chrome's own install checks (CDP's `Page.getInstallabilityErrors`).
 */
import { readFileSync } from "node:fs"; // @kharcha
import { type BrowserContext, chromium, type Page } from "@playwright/test";
import { expect, hydrated, test } from "../support/fixtures.ts";

test.use({ serviceWorkers: "allow" });

/** The offline page's words, from messages/*.json (`error_title_offline`, `error_retry`). */
const OFFLINE = {
	en: { title: "You're offline", retry: "Try again" },
	ne: { title: "तपाईं अफलाइन हुनुहुन्छ", retry: "फेरि प्रयास गर्नुहोस्" },
} as const;

const LOCALES = ["en", "ne"] as const;
const localized = (locale: (typeof LOCALES)[number], path: string) => (locale === "ne" ? `/ne${path}` : path);

/**
 * Waits until the section's worker, registered once the page is idle, controls the page. The first
 * worker of a device takes the open pages only after it has saved its shell, so the shell is saved too.
 */
async function controlled(page: Page): Promise<void> {
	await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 30_000 });
}

/**
 * Opens the page again once the section's worker controls it, and waits for it to hydrate: the first
 * visit came before the worker, so this one is the visit the worker saves.
 */
async function savedByWorker(page: Page): Promise<void> {
	await controlled(page);
	await page.reload({ waitUntil: "networkidle" });
	await hydrated(page);
}

/** The names of the caches the worker at `scope` keeps on this device. */
const cachesOf = (page: Page, scope: string) =>
	page.evaluate(async (own) => (await caches.keys()).filter((name) => name.startsWith(own)), `app:${scope}:`);

/** Turns the network off for the test's browser, page and worker alike, and on again after `work`. */
async function offline(context: BrowserContext, work: () => Promise<void>): Promise<void> {
	await context.setOffline(true);
	try {
		await work();
	} finally {
		await context.setOffline(false);
	}
}

// apps:start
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
// apps:end

// chaal:start
test.describe("Chaal offline (decision 0472)", () => {
	test.beforeEach(async ({ harness }) => {
		await harness.resetRateLimits();
	});

	const board = (page: Page) => page.getByTestId("chaal-local-board");
	const moves = (page: Page) => page.getByTestId("chaal-moves").filter({ visible: true }).locator("[data-node]");

	for (const locale of LOCALES) {
		test(`plays the computer with the network off after one visit to Play, on its language's engine (${locale})`, async ({
			page,
			context,
		}) => {
			const scope = localized(locale, "/app/chaal");
			await page.goto(`${scope}/play`, { waitUntil: "networkidle" });
			await controlled(page);
			const files = (await cachesOf(page, scope)).find((name) => name.includes(":files:")) ?? "";
			const saved = await page.evaluate(
				async (name) => (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname),
				files,
			);
			// The engine inside the language's scope, so its worker answers it (a dedicated worker belongs to the
			// service worker whose scope holds its own address), and every piece and sound.
			const wasm = saved.find((path) => path.startsWith(`${scope}/engine/`) && path.endsWith(".wasm"));
			const sound = saved.find((path) => path.startsWith("/chaal/sounds/"));
			expect(wasm, "the engine's .wasm is saved").toBeDefined();
			expect(sound, "a sound is saved").toBeDefined();

			await offline(context, async () => {
				// A sound as a media element asks for it: a part, from the saved copy.
				const part = await page.evaluate(async (path) => {
					const response = await fetch(path, { headers: { range: "bytes=0-" } });
					return { status: response.status, range: response.headers.get("content-range") };
				}, sound ?? "");
				expect(part.status).toBe(206);
				expect(part.range).toMatch(/^bytes 0-\d+\/\d+$/);

				await page.getByTestId("chaal-play-computer-choices").locator("summary").click();
				await page.getByTestId("chaal-play-level").locator('label:has(input[value="1"])').click();
				await page.getByTestId("chaal-play-side").locator('label:has(input[value="white"])').click();
				await page.getByTestId("chaal-play-computer-start").click();
				await expect(page).toHaveURL(new RegExp(`${scope}/local/[0-9a-f-]{36}$`));
				await board(page).locator('[data-square="e2"]').click();
				await board(page).locator('[data-square="e4"]').click();
				// The engine answers from the worker's cache.
				await expect(moves(page)).toHaveCount(2, { timeout: 30_000 });
			});
		});
	}
});
// chaal:end

// kharcha:start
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
// kharcha:end

/** Every page that links a manifest, one per manifest, in English; the Nepali ones are the same under /ne. */
const MANIFEST_PAGES = [
	{ page: "/", manifest: "/manifest.webmanifest" },
	{ page: "/apps", manifest: "/apps/manifest.webmanifest" }, // @apps
	{ page: "/app/taskline", manifest: "/app/taskline/manifest.webmanifest" }, // @taskline
	{ page: "/app/kharcha", manifest: "/app/kharcha/manifest.webmanifest" }, // @kharcha
	{ page: "/app/chaal", manifest: "/app/chaal/manifest.webmanifest" }, // @chaal
	{ page: "/app/marquee", manifest: "/app/marquee/manifest.webmanifest" }, // @marquee
];

for (const locale of LOCALES) {
	test(`every manifest passes Chrome's install checks (${locale})`, async ({ baseURL }, testInfo) => {
		// A profile on disk: the suite's contexts are off the record, where Chrome installs nothing ("in-incognito").
		const context = await chromium.launchPersistentContext(testInfo.outputPath("profile"), {
			channel: "chrome",
			baseURL,
		});
		try {
			const page = context.pages()[0] ?? (await context.newPage());
			const cdp = await context.newCDPSession(page);
			for (const entry of MANIFEST_PAGES) {
				const path = locale === "ne" ? (entry.page === "/" ? "/ne/" : `/ne${entry.page}`) : entry.page;
				await page.goto(path, { waitUntil: "networkidle" });
				const manifest: { url: string; errors: Array<{ message: string }> } = await cdp.send("Page.getAppManifest");
				const manifestPath = locale === "ne" ? `/ne${entry.manifest}` : entry.manifest;
				expect(new URL(manifest.url).pathname, path).toBe(manifestPath);
				expect(manifest.errors, `${path}: the manifest's parse errors`).toEqual([]);
				const { installabilityErrors }: { installabilityErrors: Array<{ errorId: string }> } =
					await cdp.send("Page.getInstallabilityErrors");
				expect(
					installabilityErrors.map((error) => error.errorId),
					`${path}: why Chrome wouldn't install it`,
				).toEqual([]);
			}
		} finally {
			await context.close();
		}
	});
}
