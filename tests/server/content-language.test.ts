import { describe, expect, it } from "vitest";
import { withContentLanguage } from "@/server/http/content-language";

/** src/server.ts marks every HTML page with the language it was rendered in (decision 0496). */
const html = (init: ResponseInit = {}) =>
	new Response("<!doctype html><html lang='ne'></html>", {
		...init,
		headers: { "content-type": "text/html; charset=utf-8", ...init.headers },
	});

describe("withContentLanguage", () => {
	it("names the locale on an HTML page", async () => {
		const response = withContentLanguage(html(), "ne");
		expect(response.headers.get("content-language")).toBe("ne");
		expect(await response.text()).toContain("<html");
	});

	it("keeps the status of an error page", () => {
		expect(withContentLanguage(html({ status: 404 }), "en")).toMatchObject({ status: 404 });
		expect(withContentLanguage(html({ status: 404 }), "en").headers.get("content-language")).toBe("en");
	});

	it("leaves other responses alone: JSON, files, redirects", () => {
		const json = Response.json({ ok: true });
		expect(withContentLanguage(json, "ne").headers.has("content-language")).toBe(false);
		const redirect = Response.redirect("https://site.example/ne/", 308);
		expect(withContentLanguage(redirect, "ne")).toBe(redirect);
		const file = new Response("x", { headers: { "content-type": "image/png" } });
		expect(withContentLanguage(file, "ne").headers.has("content-language")).toBe(false);
	});

	it("keeps a language the page already gave", () => {
		const response = withContentLanguage(html({ headers: { "content-language": "en" } }), "ne");
		expect(response.headers.get("content-language")).toBe("en");
	});

	it("copies a response whose headers are fixed", async () => {
		const fixed = html();
		Object.defineProperty(fixed, "headers", {
			value: new Proxy(fixed.headers, {
				get(target, key) {
					if (key === "set") {
						return () => {
							throw new TypeError("immutable");
						};
					}
					const value = Reflect.get(target, key);
					return typeof value === "function" ? value.bind(target) : value;
				},
			}),
		});
		const response = withContentLanguage(fixed, "ne");
		expect(response).not.toBe(fixed);
		expect(response.headers.get("content-language")).toBe("ne");
		expect(response.headers.get("content-type")).toContain("text/html");
		expect(await response.text()).toContain("<html");
	});
});
