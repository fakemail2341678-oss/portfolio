/** GET /api/health for uptime monitors, and the request id every response carries. */
import { expect, test } from "../support/fixtures.ts";

test("the health endpoint answers 200 JSON with the database latency, never cached", async ({ request }) => {
	const response = await request.get("/api/health");
	expect(response.status()).toBe(200);
	expect(response.headers()["content-type"]).toMatch(/^application\/json/);
	expect(response.headers()["cache-control"]).toBe("no-store");
	const body = await response.json();
	expect(body).toMatchObject({ status: "ok", checks: { database: { status: "ok" } } });
	expect(typeof body.checks.database.latencyMs).toBe("number");
	expect((await request.head("/api/health")).status()).toBe(200);
});

test("every response has its own request id", async ({ request }) => {
	const ids = await Promise.all(
		["/", "/api/health", "/no-such-page"].map(async (path) => (await request.get(path)).headers()["x-request-id"]),
	);
	for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{36}$/);
	expect(new Set(ids).size).toBe(ids.length);
});

test("a page address in another form is one permanent redirect to its canonical form", async ({ request }) => {
	// The router and Paraglide answer these with a 307; src/server.ts answers first with a 308 (decision 0494).
	const redirects: ReadonlyArray<readonly [string, string]> = [
		["/ne", "/ne/"],
		["/health/", "/health"],
		["/ne/health/?x=1", "/ne/health?x=1"],
	];
	for (const [path, location] of redirects) {
		const headerSets: ReadonlyArray<Record<string, string>> = [{}, { "sec-fetch-dest": "document" }];
		for (const headers of headerSets) {
			const response = await request.get(path, { headers, maxRedirects: 0 });
			expect(response.status(), path).toBe(308);
			expect(response.headers().location, path).toBe(location);
			expect((await request.get(location, { headers, maxRedirects: 0 })).status(), location).toBe(200);
		}
	}
});

test("a page names its language in Content-Language, JSON names none", async ({ request }) => {
	// src/server.ts adds it to every HTML response, the header's twin of <html lang> (decision 0496).
	expect((await request.get("/health")).headers()["content-language"]).toBe("en");
	expect((await request.get("/ne/health")).headers()["content-language"]).toBe("ne");
	expect((await request.get("/api/health")).headers()["content-language"]).toBeUndefined();
});

test("a path with malformed percent-encoding is a quick 400, not a hung request", async ({ request }) => {
	// Nitro's h3 before 2.0.8 threw an uncaught URIError on these and never answered (Task 45 follow-up).
	for (const path of ["/work/%E0", "/l/%E0"]) {
		const response = await request.get(path, { timeout: 5000, maxRedirects: 0 });
		expect(response.status(), path).toBe(400);
	}
	expect((await request.get("/api/health")).status()).toBe(200);
});
