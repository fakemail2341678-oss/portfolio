/**
 * The status pages (decision 0308): the request id on a server-rendered one, offline from a
 * failed navigation, and the static 404 and 500 pages under the review's checks.
 */
import { expect, hydrated, RESOURCE_STATUS, test } from "../support/fixtures.ts";
import { reviewPage } from "../support/review.ts";

test("a server-rendered 404 shows the request's id, and keeps it once hydrated", async ({ page, guard }) => {
	guard.allow(RESOURCE_STATUS(404));
	const response = await page.goto("/no-such-page", { waitUntil: "networkidle" });
	expect(response?.status()).toBe(404);
	const id = response?.headers()["x-request-id"];
	expect(id).toMatch(/^[0-9a-f-]{36}$/);
	await expect(page.getByTestId("not-found-page")).toHaveAttribute("data-status", "not-found");
	await expect(page.getByText(`Reference: ${id}`)).toBeVisible();
});

test("a navigation that fails with no network shows the offline page, and Try again recovers", async ({
	page,
	guard,
}) => {
	// Each browser's words for a request that can't load offline: Chrome's, Firefox's, WebKit's; and for
	// the page's code split off with import(), when it wasn't loaded before (Chrome's is "Failed to fetch").
	guard.allow(
		/Failed to fetch|ERR_INTERNET_DISCONNECTED|net::|NetworkError when attempting to fetch|Load failed|WebKit encountered an internal error|error loading dynamically imported module|Importing a module script failed/,
	);
	await page.goto("/dev/examples/errors", { waitUntil: "networkidle" });
	// Hydrated first: before it, the click is a full page load, which offline is Chrome's own error page.
	await hydrated(page);
	await page.context().setOffline(true);
	await page.getByTestId("error-forbidden").click();
	const offline = page.getByTestId("error-page");
	await expect(offline).toHaveAttribute("data-status", "offline");
	await expect(offline.getByRole("heading", { name: "You're offline" })).toBeVisible();
	await page.context().setOffline(false);
	await offline.getByRole("button", { name: "Try again" }).click();
	await expect(page.getByTestId("error-page")).toHaveAttribute("data-status", "forbidden");
});

test("the session-ended page signs in again and says why", async ({ page, guard }) => {
	guard.allow(RESOURCE_STATUS(401));
	await page.goto("/dev/examples/errors?case=session-ended", { waitUntil: "networkidle" });
	await page.getByRole("link", { name: "Sign in again" }).click();
	await expect(page).toHaveURL(/\/login\?.*reason=session-ended/);
	await expect(page.getByText(/session ended/i).first()).toBeVisible();
});

for (const status of [404, 500] as const) {
	test.describe(`static ${status} page`, () => {
		test("is served with its own policy", async ({ request }) => {
			const response = await request.get(`/${status}.html`);
			expect(response.status()).toBe(200);
			expect(response.headers()["content-security-policy"]).toContain("default-src 'none'");
			const html = await response.text();
			expect(html).toContain('<section lang="ne">');
		});
		for (const theme of ["light", "dark"] as const) {
			for (const width of [390, 768, 1280]) {
				test.describe(`${theme} ${width}`, () => {
					test.use({ colorScheme: theme, viewport: { width, height: 900 } });
					test("passes the review", async ({ page }) => {
						await reviewPage(page, `/${status}.html`);
					});
				});
			}
		}
	});
}
