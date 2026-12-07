/**
 * G41 (decision 0408): the outside services down or timing out. The harness answers for TMDB,
 * Lichess, Cloudinary and Gemini, and a test makes one fail (`harness.fault`, e2e/harness/faults.ts),
 * so the app's own calls meet it through `createOutbound`. Each page shows its error state, and
 * recovers once the service answers again; what a service already answered keeps working.
 */
import type { Page } from "@playwright/test";
import { GEMINI_ANSWER } from "../harness/gemini.ts"; // @taskline
import { marqueeFixturePath } from "../harness/tmdb.ts"; // @marquee
import { expect, signedIn, test } from "../support/fixtures.ts";

const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });

test.afterEach(async ({ harness }) => {
	await harness.clearFaults();
});

test.describe("signed in as the admin", () => {
	test.use(signedIn("admin"));

	test.beforeEach(async ({ harness }) => {
		await harness.resetRateLimits();
	});

	// marquee:start
	// What a page says when a service it reads didn't answer, and its retry: the route's status page.
	// Chaal's block says the same in its own words, so a project keeping either compiles (no other uses).
	const UNAVAILABLE = "A service this page depends on isn't responding";
	const tryAgain = (page: Page) => page.getByRole("button", { name: "Try again", exact: true });

	/** Empties Marquee's TMDB cache, so the next page asks TMDB. */
	const purgeMarquee = async (page: Page) => {
		await open(page, "/admin/marquee/settings");
		await page.getByTestId("marquee-purge").click();
		await page.getByRole("alertdialog").getByRole("button", { name: "Purge", exact: true }).click();
		await expect(page.getByText("The cache is purged.")).toBeVisible();
	};

	for (const mode of ["down", "slow"] as const) {
		test(`TMDB ${mode === "down" ? "down" : "timing out"}: a title's page says so, and Try again recovers`, async ({
			page,
			harness,
			guard,
		}) => {
			guard.allow(/status of 50\d/);
			await purgeMarquee(page);
			await harness.fault("tmdb", mode);
			await open(page, marqueeFixturePath("movie"));
			await expect(page.getByText(UNAVAILABLE)).toBeVisible();
			await harness.clearFaults();
			await tryAgain(page).click();
			await expect(page.getByTestId("title-keywords")).toBeVisible();
		});
	}

	test("TMDB down: a page TMDB already answered keeps working from the cache", async ({ page, harness }) => {
		await open(page, marqueeFixturePath("series"));
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await harness.fault("tmdb", "down");
		await page.reload({ waitUntil: "networkidle" });
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
	});
	// marquee:end

	// chaal:start
	test("Lichess unreachable: a player's page says so, and Try again recovers", async ({ page, harness, guard }) => {
		guard.allow(/status of 50\d/);
		await open(page, "/admin/chaal/settings");
		await page.getByTestId("chaal-purge").click();
		await page.getByRole("alertdialog").getByRole("button", { name: "Purge", exact: true }).click();
		await expect(page.getByText("The cache was purged.")).toBeVisible();

		await harness.fault("lichess", "reset");
		await open(page, "/app/chaal/players/nihalsarin2004");
		// Chaal's own status page.
		await expect(page.getByText("A service this page depends on isn't responding")).toBeVisible();
		await harness.clearFaults();
		await page.getByRole("button", { name: "Try again", exact: true }).click();
		await expect(page.getByTestId("chaal-player-header")).toContainText("nihalsarin2004", { ignoreCase: true });
	});
	// chaal:end

	// taskline:start
	test("Gemini down, then slow: Summarize says it failed, then waits and answers", async ({ page, harness }) => {
		await open(page, "/app/taskline/team/t/WEB-1");
		await page.getByRole("tab", { name: "Activity" }).click();
		const panel = page.getByTestId("task-summary");
		const summarize = panel.getByRole("button", { name: "Summarize" });

		await harness.fault("gemini", "down");
		await summarize.click();
		await expect(page.getByText("The AI couldn't help with this task")).toBeVisible();
		await expect(panel).not.toContainText(GEMINI_ANSWER);

		await harness.fault("gemini", "slow", 3_000);
		await summarize.click();
		await expect(panel.getByRole("button", { name: "Summarizing…" })).toBeDisabled();
		await expect(panel).toContainText(GEMINI_ANSWER, { timeout: 20_000 });
	});
	// taskline:end
});

// kharcha:start
test("Cloudinary down: a receipt's upload says it failed, and the next one lands", async ({ page, harness, guard }) => {
	guard.allow(/status of 503|Failed to load resource/);
	await harness.resetRateLimits();
	await open(page, "/app/kharcha");
	await page.getByTestId("kharcha-try").click();
	await expect(page).toHaveURL(/\/app\/kharcha\/home$/);
	await page.getByTestId("kharcha-onboarding").getByRole("button", { name: "Skip" }).click();
	await page.getByTestId("kharcha-new").click();
	await page.getByTestId("kharcha-create-expense").click();
	const dialog = page.getByTestId("kharcha-expense-dialog");
	const receipt = {
		name: "receipt.png",
		mimeType: "image/png",
		buffer: Buffer.from(
			"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
			"base64",
		),
	};

	await harness.fault("cloudinary", "down");
	await dialog.getByTestId("kharcha-receipt-input").setInputFiles(receipt);
	await expect(dialog.getByRole("alert")).toBeVisible();
	await expect(dialog.getByRole("button", { name: "Open receipt 1" })).toHaveCount(0);

	await harness.clearFaults();
	await dialog.getByTestId("kharcha-receipts").getByRole("button", { name: "Close", exact: true }).click();
	await dialog.getByTestId("kharcha-receipt-input").setInputFiles(receipt);
	await expect(dialog.getByRole("button", { name: "Open receipt 1" })).toBeVisible();
});
// kharcha:end
