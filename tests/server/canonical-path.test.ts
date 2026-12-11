import { describe, expect, it } from "vitest";
import { localizeHref } from "@/paraglide/runtime";
import { paraglideMiddleware } from "@/paraglide/server.js";
import { redirectToCanonicalPath } from "@/server/http/canonical-path";

/**
 * src/server.ts answers a page address in a non-canonical form with one 308 before Paraglide
 * and the router see it (decision 0494); both would answer the same correction with a 307.
 */
const ORIGIN = "https://site.example";

function redirectOf(path: string, method = "GET"): { status: number; location: string | null } | null {
	const response = redirectToCanonicalPath(new Request(`${ORIGIN}${path}`, { method }));
	return response === null ? null : { status: response.status, location: response.headers.get("location") };
}

describe("redirectToCanonicalPath", () => {
	it.each([
		["/ne", "/ne/"],
		["/ne?x=1", "/ne/?x=1"],
		["/ne//", "/ne/"],
		["/work/", "/work"],
		["/work//", "/work"],
		["/ne/work/", "/ne/work"],
		["/journal/a-post/?utm_source=x", "/journal/a-post?utm_source=x"],
		["/app/marquee/", "/app/marquee"],
	])("sends %s to %s with one 308", (path, location) => {
		expect(redirectOf(path)).toEqual({ status: 308, location });
	});

	it("answers HEAD as GET", () => {
		expect(redirectOf("/work/", "HEAD")).toEqual({ status: 308, location: "/work" });
	});

	it.each(["/", "/ne/", "/work", "/ne/work", "/work?x=1", "/ne/?x=1"])("lets the canonical %s through", (path) => {
		expect(redirectOf(path)).toBeNull();
	});

	it.each([
		["/work/", "POST"],
		["/api/health/", "GET"],
		["/_serverFn/abc/", "GET"],
	])("leaves %s (%s) alone", (path, method) => {
		expect(redirectOf(path, method)).toBeNull();
	});

	it("redirects to the home pages Paraglide links to", () => {
		expect(redirectOf("/ne")?.location).toBe(localizeHref("/", { locale: "ne" }));
		expect(localizeHref("/", { locale: "en" })).toBe("/");
	});

	it.each(["/ne", "/work/", "/ne/work/", "/ne/about/"])(
		"leaves Paraglide nothing to redirect after %s",
		async (path) => {
			const location = redirectOf(path)?.location;
			expect(location).toBeTruthy();
			const request = new Request(`${ORIGIN}${location}`, { headers: { "sec-fetch-dest": "document" } });
			const response = await paraglideMiddleware(request, () => new Response("page", { status: 200 }));
			expect(response.status).toBe(200);
		},
	);
});
