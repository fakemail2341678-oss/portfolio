/**
 * What the offline flows of the installable sections share (decisions 0470 to 0474): the two
 * languages, a section's address in one, waiting for its worker, its caches, and the network off.
 * The flows are one spec per layer (`e2e/flows/pwa-<layer>.spec.ts`), so `pnpm strip-demo` removes
 * each with its layer, and this file with the last of them (strip-demo's SHARED).
 */
import type { BrowserContext, Page } from "@playwright/test";

/** The languages every offline flow runs in. */
export const LOCALES = ["en", "ne"] as const;

/** A path in a language: the Nepali one under /ne. */
export const localized = (locale: (typeof LOCALES)[number], path: string) => (locale === "ne" ? `/ne${path}` : path);

/**
 * Waits until the section's worker, registered once the page is idle, controls the page. The first
 * worker of a device takes the open pages only after it has saved its shell, so the shell is saved too.
 */
export async function controlled(page: Page): Promise<void> {
	await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 30_000 });
}

/**
 * The names of the caches the worker at `scope` keeps on this device.
 * @public /apps's and Chaal's flows read them; Kharcha's doesn't, so a row keeping only Kharcha has no caller.
 */
export const cachesOf = (page: Page, scope: string) =>
	page.evaluate(async (own) => (await caches.keys()).filter((name) => name.startsWith(own)), `app:${scope}:`);

/** Turns the network off for the test's browser, page and worker alike, and on again after `work`. */
export async function offline(context: BrowserContext, work: () => Promise<void>): Promise<void> {
	await context.setOffline(true);
	try {
		await work();
	} finally {
		await context.setOffline(false);
	}
}
