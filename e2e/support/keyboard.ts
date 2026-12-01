/**
 * The keyboard-only flows' helpers (Part 9 Task 123a, decision 0352): a control is reached by
 * pressing a key, never clicked or focused directly, so the flow proves the page works
 * without a mouse. Kharcha's (Task 97) and Chaal's (Task 85) flows keep their own copies.
 */
import type { Locator, Page } from "@playwright/test";

/** Whether the element has the focus. */
const focused = (target: Locator) => target.evaluate((element) => element === document.activeElement);

/** Presses `key` (Tab, or an arrow in a menu) until `target` has the focus; fails after `limit` presses. */
export async function pressTo(page: Page, target: Locator, key = "Tab", limit = 120): Promise<void> {
	for (let presses = 0; presses < limit; presses += 1) {
		if (await focused(target)) return;
		await page.keyboard.press(key);
	}
	// The last press may be the one that reached it.
	if (await focused(target)) return;
	throw new Error(`not reached with ${limit} presses of ${key}`);
}

/**
 * Tabs to `target` and presses Enter on it.
 *
 * @public
 */
export async function activate(page: Page, target: Locator, key = "Tab"): Promise<void> {
	await pressTo(page, target, key);
	await page.keyboard.press("Enter");
}

/** Presses a shell's "go to" sequence: G, then a letter. */
export async function goTo(page: Page, letter: string): Promise<void> {
	await page.keyboard.press("g");
	await page.keyboard.press(letter);
}
