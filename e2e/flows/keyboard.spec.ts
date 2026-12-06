/**
 * The key map and the kit's accessibility (decision 0311): the same keys in every shell,
 * the single-key switch, a list and a form from the keyboard, focus that comes back, and
 * a visible focus in a forced-colours theme.
 */
import type { Page } from "@playwright/test";
import { expect, hydrated, signedIn, test } from "../support/fixtures.ts";
import { pressMod } from "../support/keyboard.ts";

test.use(signedIn("admin"));

/** Opens a page and waits for hydration: every test here starts with a key. */
const open = async (page: Page, path: string) => {
	await page.goto(path, { waitUntil: "networkidle" });
	await hydrated(page);
};

test("the list and the form from the keyboard, and the single-key switch", async ({ page }) => {
	await open(page, "/admin/test-crud");
	const opener = page.getByRole("link", { name: "New item" }).first();
	await opener.focus();

	// ? opens the dialog, which lists the shell's keys and the list's.
	await page.keyboard.press("Shift+?");
	const dialog = page.getByTestId("shortcuts-dialog");
	await expect(dialog).toBeVisible();
	await expect(dialog.getByText("Go home")).toBeVisible();
	await expect(dialog.getByText("Next row")).toBeVisible();
	await expect(dialog.getByText("Create", { exact: true })).toBeVisible();

	// Single keys off: C does nothing, and the dialog drops it; Ctrl/⌘+/ still opens the dialog.
	await dialog.getByTestId("single-keys-switch").click();
	await expect(dialog.getByText("Create", { exact: true })).toHaveCount(0);
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	// The focus is back where it was, not on <body>.
	await expect(opener).toBeFocused();
	await page.keyboard.press("c");
	await expect(page).toHaveURL(/\/admin\/test-crud$/);
	await pressMod(page, "/");
	await expect(dialog).toBeVisible();
	await dialog.getByTestId("single-keys-switch").click();
	await page.keyboard.press("Escape");

	// The preference is a cookie: the server renders the next page with it.
	await page.reload({ waitUntil: "networkidle" });
	await hydrated(page);
	await page.keyboard.press("j");
	await expect(page.locator("tr[data-row-id]").first().locator(":focus")).toHaveCount(1);
	await page.keyboard.press("j");
	await expect(page.locator("tr[data-row-id]").nth(1).locator(":focus")).toHaveCount(1);
	await page.keyboard.press("k");
	await expect(page.locator("tr[data-row-id]").first().locator(":focus")).toHaveCount(1);

	// C follows "New item"; Mod+S on the form validates and stays (the title is required).
	await page.locator("body").click({ position: { x: 1, y: 1 } });
	await page.keyboard.press("c");
	await expect(page).toHaveURL(/\/admin\/test-crud\/new$/);
	await page.getByLabel("Title", { exact: true }).focus();
	await pressMod(page, "s");
	await expect(page.getByLabel("Title", { exact: true })).toHaveAttribute("aria-invalid", "true");

	// G then H: the admin's home.
	await page.locator("body").click({ position: { x: 1, y: 1 } });
	await page.keyboard.press("g");
	await page.keyboard.press("h");
	await expect(page).toHaveURL(/\/admin$/);
});

test("every shell opens the same dialog with ?", async ({ page }) => {
	for (const [path, id] of [
		["/apps", "shortcuts-dialog"],
		["/account", "shortcuts-dialog"],
		["/app/marquee", "shortcuts-dialog"],
		["/app/chaal", "chaal-shortcuts"],
	] as const) {
		await open(page, path);
		await page.keyboard.press("Shift+?");
		await expect(page.getByTestId(id), path).toBeVisible();
		await expect(page.getByTestId("single-keys-switch"), path).toBeVisible();
		await page.keyboard.press("Escape");
	}
});

test("forced colours: the focused control has an outline; the first Tab is the skip link", async ({ page }) => {
	await page.emulateMedia({ forcedColors: "active" });
	await open(page, "/admin/test-crud");
	await page.keyboard.press("Tab");
	await expect(page.getByRole("link", { name: /skip/i })).toBeFocused();
	await page.getByRole("link", { name: "New item" }).first().focus();
	const outline = await page.evaluate(() => {
		const style = getComputedStyle(document.activeElement as Element);
		return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
	});
	expect(outline.style).toBe("solid");
	expect(outline.width).toBeGreaterThanOrEqual(2);
});
