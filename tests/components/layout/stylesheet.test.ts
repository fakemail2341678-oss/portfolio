// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { loadStylesheet, stylesheetLink } from "@/lib/stylesheet";

/**
 * A section's own stylesheet (src/lib/stylesheet.ts, decision 0433): the loader waits for it on
 * a client-side visit, adds it once, and doesn't wait when the server's head already links it.
 */
const sheets = (href: string) =>
	Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).filter(
		(link) => link.getAttribute("href") === href,
	);

afterEach(() => {
	document.head.replaceChildren();
});

describe("loadStylesheet", () => {
	it("links the sheet and resolves only once it has loaded", async () => {
		let done = false;
		const load = loadStylesheet("/assets/marquee-a.css").then(() => {
			done = true;
		});
		const [link] = sheets("/assets/marquee-a.css");
		expect(link).toBeDefined();
		await Promise.resolve();
		expect(done).toBe(false);
		link?.dispatchEvent(new Event("load"));
		await load;
		expect(done).toBe(true);
	});

	it("adds the link once for every caller", async () => {
		const first = loadStylesheet("/assets/chaal-a.css");
		const second = loadStylesheet("/assets/chaal-a.css");
		expect(second).toBe(first);
		expect(sheets("/assets/chaal-a.css")).toHaveLength(1);
		sheets("/assets/chaal-a.css")[0]?.dispatchEvent(new Event("load"));
		await first;
	});

	it("resolves on a failed load, so the page still renders", async () => {
		const load = loadStylesheet("/assets/kharcha-a.css");
		sheets("/assets/kharcha-a.css")[0]?.dispatchEvent(new Event("error"));
		await expect(load).resolves.toBeUndefined();
	});

	it("doesn't wait or add a link when the page already links the sheet", async () => {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.setAttribute("href", "/assets/himal-a.css");
		document.head.append(link);
		await expect(loadStylesheet("/assets/himal-a.css")).resolves.toBeUndefined();
		expect(sheets("/assets/himal-a.css")).toHaveLength(1);
	});
});

describe("stylesheetLink", () => {
	it("is head()'s stylesheet link", () => {
		expect(stylesheetLink("/assets/x.css")).toEqual({ rel: "stylesheet", href: "/assets/x.css" });
	});
});
