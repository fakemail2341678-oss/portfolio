/**
 * The keyboard-only flows' helpers (Part 9 Task 123a, decision 0352): a control is reached by
 * pressing a key, never clicked or focused directly, so the flow proves the page works
 * without a mouse. Kharcha's and Chaal's flows use them too, and the core keyboard flow presses
 * Mod with `pressMod`, so the file is core: what only the products' flows call is `@public`, for a
 * project stripped of them (CI's template rows).
 */
import type { Locator, Page } from "@playwright/test";

/** Whether the element has the focus. */
const focused = (target: Locator) => target.evaluate((element) => element === document.activeElement);

/**
 * Presses `key` (Tab, or an arrow in a menu) until `target` has the focus; fails after `limit`
 * presses. Tab goes on with Shift+Tab when the target wasn't ahead: headless Firefox (G40, decision
 * 0407) wraps from the page's end to where the focus was, not to its top, so Tab alone never
 * reaches a control behind the focus.
 *
 * @public
 */
export async function pressTo(page: Page, target: Locator, key = "Tab", limit = 120): Promise<void> {
	for (const each of key === "Tab" ? ["Tab", "Shift+Tab"] : [key]) {
		for (let presses = 0; presses < limit; presses += 1) {
			if (await focused(target)) return;
			await page.keyboard.press(each);
		}
		// The last press may be the one that reached it.
		if (await focused(target)) return;
	}
	throw new Error(`not reached with ${limit} presses of ${key === "Tab" ? "Tab, then of Shift+Tab" : key}`);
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

/**
 * Presses a shell's "go to" sequence: G, then a letter.
 *
 * @public
 */
export async function goTo(page: Page, letter: string): Promise<void> {
	await page.keyboard.press("g");
	await page.keyboard.press(letter);
}

/**
 * Presses the app's Mod+`key` (TanStack Hotkeys' Mod): Meta where the user agent says Mac, as the
 * WebKit flows' Desktop Safari does (G40, decision 0407), Control elsewhere. Playwright's own
 * ControlOrMeta follows the machine the tests run on, not the page's user agent.
 */
export async function pressMod(page: Page, key: string): Promise<void> {
	const mac = await page.evaluate(() => /Macintosh|Mac OS X/.test(navigator.userAgent));
	await page.keyboard.press(`${mac ? "Meta" : "Control"}+${key}`);
}
