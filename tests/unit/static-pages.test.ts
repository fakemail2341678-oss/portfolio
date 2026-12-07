import { HTTPError } from "nitro";
import { describe, expect, it } from "vitest";
import { STATIC_PAGE_CSP } from "@/lib/http/csp";
import { staticErrorPage } from "@/server/http/static-pages";
import errorPage from "@/server/plugins/error-page";

/**
 * The static 404 and 500 pages (decision 0308). The files in public/ are this module's output:
 * a changed message or style fails here until `pnpm vitest run tests/unit/static-pages.test.ts -u`
 * writes them again.
 */
describe("static error pages", () => {
	it.each([404, 500] as const)("public/%s.html is the generated page", async (status) => {
		await expect(staticErrorPage(status)).toMatchFileSnapshot(`../../public/${status}.html`);
	});

	it("says it in both languages, with a way forward in each", () => {
		const page = staticErrorPage(404);
		expect(page).toContain('<section lang="en"><h1>Page not found</h1>');
		expect(page).toContain('<section lang="ne"><h2>पेज भेटिएन</h2>');
		expect(page).toContain('href="/ne"');
		expect(staticErrorPage(500)).toContain("try again in a few minutes");
	});

	it("needs nothing from the app: no script, no stylesheet link, a skip link to <main>", () => {
		for (const status of [404, 500] as const) {
			const page = staticErrorPage(status);
			expect(page).not.toMatch(/<script|rel="stylesheet"|https?:\/\//);
			expect(page).toContain('<a class="skip" href="#main">');
			expect(page).toContain('<main id="main"');
		}
		expect(STATIC_PAGE_CSP).toContain("default-src 'none'");
	});

	it("escapes the messages", () => {
		expect(staticErrorPage(404)).toContain("you&#39;re looking for");
	});
});

describe("Nitro's error handler", () => {
	const answer = (error: unknown, init: { method?: string; accept?: string } = {}) =>
		errorPage(
			error as HTTPError,
			{
				req: new Request("https://app.example.com/x", {
					method: init.method ?? "GET",
					headers: { accept: init.accept ?? "text/html,application/xhtml+xml" },
				}),
			} as never,
			{ defaultHandler: () => ({}) },
		) as Response | undefined;

	it("gives a browser the static 500 when the server itself failed, and the 404 for no route", async () => {
		const crash = answer(new Error("boom"));
		expect(crash?.status).toBe(500);
		expect(crash?.headers.get("content-security-policy")).toBe(STATIC_PAGE_CSP);
		expect(await crash?.text()).toBe(staticErrorPage(500));
		expect(answer(new HTTPError({ status: 404 }))?.status).toBe(404);
	});

	it("leaves everything else to Nitro: API clients, other methods, other statuses", () => {
		expect(answer(new Error("boom"), { accept: "application/json" })).toBeUndefined();
		expect(answer(new Error("boom"), { method: "POST" })).toBeUndefined();
		expect(answer(new HTTPError({ status: 400 }))).toBeUndefined();
	});
});
