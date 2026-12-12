/**
 * Every manifest passes Chrome's own install checks (decision 0473; CDP's `Page.getAppManifest` and
 * `Page.getInstallabilityErrors`), in both languages. The installable sections offline are one spec
 * per layer: `pwa-apps.spec.ts`, `pwa-chaal.spec.ts` and `pwa-kharcha.spec.ts`.
 */
import { chromium } from "@playwright/test";
import { expect, test } from "../support/fixtures.ts";

const LOCALES = ["en", "ne"] as const;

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
