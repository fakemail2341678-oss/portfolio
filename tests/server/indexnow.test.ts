import { describe, expect, it, vi } from "vitest";
import { announceAfter, INDEXNOW_ENDPOINT, indexNow, indexNowKeyResponse, submitIndexNow } from "@/server/seo/indexnow";

/**
 * IndexNow (src/server/seo/indexnow.ts, decision 0498): the key file at /indexnow.txt, and one
 * submission of the changed addresses to api.indexnow.org, never thrown out of a write.
 */
const SITE = "https://site.example";
const KEY = "0123abcd-key";

const keyFile = async (path: string, key: string | undefined) => {
	const response = await indexNowKeyResponse(new Request(`${SITE}${path}`), key);
	return { status: response.status, type: response.headers.get("content-type"), body: await response.text() };
};

/** A fetch that records its calls and answers with `status` (or fails, for "network"). */
const fakeFetch = (status: number | "network") => {
	const calls: Array<{ url: string; method: string | undefined; type: string | null; body: unknown }> = [];
	const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
		calls.push({
			url: String(input),
			method: init?.method,
			type: new Headers(init?.headers).get("content-type"),
			body: JSON.parse(String(init?.body)),
		});
		if (status === "network") throw new TypeError("fetch failed");
		return new Response(null, { status });
	});
	return { fetcher: fetcher as typeof fetch, calls };
};

describe("the key file", () => {
	it("is the key alone, as plain text, at /indexnow.txt", async () => {
		expect(await keyFile("/indexnow.txt", KEY)).toEqual({
			status: 200,
			type: "text/plain; charset=utf-8",
			body: KEY,
		});
	});

	it("is a 404 without a key, and at /ne/indexnow.txt", async () => {
		expect((await keyFile("/indexnow.txt", undefined)).status).toBe(404);
		expect((await keyFile("/ne/indexnow.txt", KEY)).status).toBe(404);
	});
});

describe("submitIndexNow", () => {
	it("sends the host, the key, the key file's address and the addresses once each", async () => {
		const { fetcher, calls } = fakeFetch(200);
		const urls = [`${SITE}/work/a`, `${SITE}/ne/work/a`, `${SITE}/work/a`];
		expect(await submitIndexNow(urls, { key: KEY, siteUrl: SITE, fetcher })).toBe(true);
		expect(calls).toEqual([
			{
				url: INDEXNOW_ENDPOINT,
				method: "POST",
				type: "application/json; charset=utf-8",
				body: {
					host: "site.example",
					key: KEY,
					keyLocation: `${SITE}/indexnow.txt`,
					urlList: [`${SITE}/work/a`, `${SITE}/ne/work/a`],
				},
			},
		]);
	});

	it("leaves out addresses on another host, and sends nothing when none is left", async () => {
		const { fetcher, calls } = fakeFetch(200);
		await submitIndexNow([`${SITE}/journal/b`, "https://other.example/x"], { key: KEY, siteUrl: SITE, fetcher });
		expect(calls[0]?.body).toMatchObject({ urlList: [`${SITE}/journal/b`] });
		expect(await submitIndexNow(["https://other.example/x"], { key: KEY, siteUrl: SITE, fetcher })).toBe(false);
		expect(calls).toHaveLength(1);
	});

	it("takes 202 (the key is being checked) as sent", async () => {
		const { fetcher } = fakeFetch(202);
		expect(await submitIndexNow([`${SITE}/`], { key: KEY, siteUrl: SITE, fetcher })).toBe(true);
	});

	it.each([403, 422, 429, "network"] as const)("returns false on %s, and never throws", async (status) => {
		const { fetcher } = fakeFetch(status);
		await expect(submitIndexNow([`${SITE}/`], { key: KEY, siteUrl: SITE, fetcher })).resolves.toBe(false);
	});
});

describe("the announcer", () => {
	it("does nothing without INDEXNOW_KEY (the tests' and a laptop's case)", () => {
		const spy = vi.spyOn(globalThis, "fetch");
		indexNow([`${SITE}/`]);
		expect(spy).not.toHaveBeenCalled();
		spy.mockRestore();
	});

	it("announceAfter hands a copy of the addresses to the announcer, and nothing when there are none", () => {
		const announce = vi.fn();
		announceAfter(announce, []);
		announceAfter(undefined, [`${SITE}/`]);
		expect(announce).not.toHaveBeenCalled();
		announceAfter(announce, [`${SITE}/`]);
		expect(announce).toHaveBeenCalledWith([`${SITE}/`]);
	});
});
