import { describe, expect, it } from "vitest";
import { paraglideMiddleware } from "@/paraglide/server.js";
import { collapseLeadingSlashes } from "@/server/http/leading-slashes";

/**
 * src/server.ts answers a path that starts with "//" before Paraglide's middleware sees it
 * (decision 0354). Paraglide fills the path into its URL pattern and parses it again, so
 * its locale redirect for a document request could otherwise name another host.
 */
const ORIGIN = "https://site.example";

/** The request through the guard, then Paraglide, as src/server.ts runs them; the Location, resolved. */
async function locationOf(path: string): Promise<string | null> {
	const request = new Request(`${ORIGIN}${path}`, { headers: { "sec-fetch-dest": "document" } });
	const response =
		collapseLeadingSlashes(request) ??
		(await paraglideMiddleware(request, () => new Response("page", { status: 200 })));
	const location = response.headers.get("location");
	return location === null ? null : new URL(location, request.url).href;
}

describe("collapseLeadingSlashes", () => {
	it.each([
		["//evil.example?token=abc", `${ORIGIN}/evil.example?token=abc`],
		["///evil.example/x", `${ORIGIN}/evil.example/x`],
		["/.//evil.example?token=abc", `${ORIGIN}/evil.example?token=abc`],
		["/%2e%2e//evil.example", `${ORIGIN}/evil.example`],
	])("sends %s to the same path under one slash, on this site", async (path, location) => {
		expect(await locationOf(path)).toBe(location);
	});

	it.each(["/", "/ne/account?tab=1", "/a//b", "/ne//evil.example"])("lets %s through", (path) => {
		expect(collapseLeadingSlashes(new Request(`${ORIGIN}${path}`))).toBeNull();
	});

	it.each(["/", "/ne", "/account?x=1", "/a//b", "/ne//evil.example"])(
		"never lets Paraglide redirect %s off the site",
		async (path) => {
			const location = await locationOf(path);
			if (location !== null) expect(new URL(location).origin).toBe(ORIGIN);
		},
	);
});
