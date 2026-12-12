/**
 * Chaal offline (decision 0472), on the production build with service workers allowed (the suite
 * blocks them): after one visit to Play, the computer plays with the network off on the language's
 * own copy of the engine, and a sound is answered in parts from the saved copy.
 */
import type { Page } from "@playwright/test";
import { expect, test } from "../support/fixtures.ts";
import { cachesOf, controlled, LOCALES, localized, offline } from "../support/offline.ts";

test.use({ serviceWorkers: "allow" });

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
