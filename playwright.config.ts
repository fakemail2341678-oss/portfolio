// learn:start suite
import { defineConfig, devices } from "@playwright/test";
import { E2E } from "./e2e/harness/config.ts";
import { workersFor } from "./scripts/lib/workers.ts";

/**
 * Chrome, as every project but G40's runs it: the installed Chrome, as in the Storybook tests (no
 * browser download: GitHub's runners ship it). Per project, not in the shared `use`: Playwright's
 * merge skips `undefined`, so a Firefox project couldn't take `channel` back.
 */
const chrome = { ...devices["Desktop Chrome"], channel: "chrome" };

/**
 * The e2e suite (`pnpm test:e2e`): flows and the browser review, against a
 * production build started by e2e/harness/server.ts. See docs/guides/testing.md.
 */
export default defineConfig({
	testDir: "e2e",
	outputDir: "test-results",
	forbidOnly: Boolean(process.env.CI),
	// One retry everywhere: a rare load-related layout shift shouldn't fail a 350-test run. A test that
	// passes only on its retry is still reported as flaky (and records a trace on that retry).
	retries: 1,
	// From the machine's free memory (scripts/lib/workers.ts): Playwright's own default, half the
	// processors, started 6 workers and some 57 Chromes on an 11.7 GB laptop and ran it out of memory.
	workers: workersFor("e2e"),
	// A runner that stops answering ends by itself: when Chrome drew no frame (a locked, hot laptop),
	// the run printed nothing for 16 minutes and left its Chromes behind (decision 0295). The whole
	// suite takes about an hour on two workers; a CI shard takes a fifth of that.
	globalTimeout: 2 * 60 * 60_000,
	// The slowest tests are named at the end of every run, so a slow one isn't hidden by its retry.
	reportSlowTests: { max: 10, threshold: 20_000 },
	reporter: [
		...(process.env.CI ? [["github"] as const] : [["list"] as const]),
		["html", { open: "never" }],
		// The gates runner reads each test's result from it, to tell G18, G19 and G20 apart (decision 0399).
		...(process.env.E2E_JSON_REPORT ? [["json", { outputFile: process.env.E2E_JSON_REPORT }] as const] : []),
	],
	timeout: 60_000,
	expect: { timeout: 10_000 },
	use: {
		baseURL: E2E.baseURL,
		locale: "en-US",
		timezoneId: "Asia/Kathmandu",
		trace: "on-first-retry",
		// No service worker: an installable section registers one once idle (decision 0470), and page.route
		// can't see what a worker answers. A spec about the workers allows them for itself (test.use).
		serviceWorkers: "block",
		screenshot: "only-on-failure",
	},
	// No setup project: tests sign in on demand (signInState in e2e/support/fixtures.ts), which also works
	// in UI mode, where a setup project only runs when it's ticked. UI mode starts with the first project.
	projects: [
		// Flows run their tests in order within a file (they share rate limits and data).
		{ name: "flows", testMatch: /flows\/.*\.spec\.ts/, use: chrome },
		{ name: "review", testMatch: /review\.spec\.ts/, fullyParallel: true, use: chrome },
		// learn:end suite
		// learn:start browsers
		// The flows in Firefox and WebKit (G40), only when `pnpm test:browsers` asks (decision 0407).
		// The PWA flows stay Chromium's: Playwright supports service workers in Chromium only, and the
		// install checks are Chrome's own (CDP).
		...(process.env.BROWSERS
			? [
					{
						name: "flows-firefox",
						testMatch: /flows\/.*\.spec\.ts/,
						testIgnore: /flows\/pwa(?:-[a-z]+)?\.spec\.ts/,
						use: devices["Desktop Firefox"],
					},
					{
						name: "flows-webkit",
						testMatch: /flows\/.*\.spec\.ts/,
						testIgnore: /flows\/pwa(?:-[a-z]+)?\.spec\.ts/,
						use: devices["Desktop Safari"],
					},
				]
			: []),
		// learn:end browsers
		// learn:start network
		// The network faults (G41), only when `pnpm test:network` asks (decision 0408): a fault is the whole
		// harness's, so they run alone, one test at a time.
		...(process.env.NETWORK ? [{ name: "network", testMatch: /network\/.*\.spec\.ts/, use: chrome }] : []),
		// learn:end network
		// learn:start visual
		// The visual snapshots, only when `pnpm test:visual` asks (decision 0352).
		...(process.env.VISUAL ? [{ name: "visual", testMatch: /visual\/.*\.spec\.ts/, retries: 0, use: chrome }] : []),
		// The same snapshots in Chromium in Playwright's Linux image (G43), only when `pnpm test:visual --linux`
		// asks (decision 0410). Named for the browser's platform, not the runner's: Windows and CI take one set.
		...(process.env.VISUAL_LINUX
			? [
					{
						name: "visual-linux",
						testMatch: /visual\/.*\.spec\.ts/,
						retries: 0,
						snapshotPathTemplate: "{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}{-projectName}{ext}",
						use: devices["Desktop Chrome"],
					},
				]
			: []),
		// learn:end visual
		// portfolio:start
		// The portfolio's screenshots of the products, only when `pnpm portfolio:screens` asks (decision 0342).
		...(process.env.PORTFOLIO_SCREENS
			? [{ name: "screens", testMatch: /screens\/.*\.spec\.ts/, retries: 0, use: chrome }]
			: []),
		// portfolio:end
	],
	// learn:start server
	webServer: {
		command: "node e2e/harness/server.ts",
		url: `${E2E.baseURL}/health`,
		// Includes the production build.
		timeout: 300_000,
		reuseExistingServer: !process.env.CI,
		// Build and harness progress stay quiet; server errors (stderr) are shown.
		stdout: "ignore",
		stderr: "pipe",
	},
	// learn:end server
});
