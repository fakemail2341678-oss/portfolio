import "@tanstack/react-start/server-only";
import { clientEnv } from "@/lib/env/client";
import { serverEnv } from "../env";
import { createOutbound, type Outbound } from "../http/outbound";
import { errorFields, log } from "../log";
import { textResponse } from "./response";

/**
 * IndexNow (decision 0498): when a public page changes, its addresses are sent to
 * api.indexnow.org, which shares them with Bing, Yandex, Naver, Seznam and the others that take
 * part (Google doesn't). The site proves it owns the addresses with the key file at
 * `/indexnow.txt`, named in each submission as `keyLocation`: at the root, it covers every
 * address of the host. Without `INDEXNOW_KEY` nothing is sent and the file is a 404.
 */

/** Where submissions go: the shared endpoint forwards them to every engine that takes part. */
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

/** The key file's address, at the root so that it covers the whole host. */
export const INDEXNOW_KEY_PATH = "/indexnow.txt";

/** The most addresses one submission may carry (the protocol's limit). */
const MAX_URLS = 10_000;

/** api.indexnow.org only, 5 s, a POST sent once (src/server/http/outbound.ts). */
const indexNowFetch = createOutbound({ service: "indexnow", bases: [INDEXNOW_ENDPOINT], timeoutMs: 5_000 });

/** Tells the search engines that these absolute addresses changed, after the write committed. */
export type Announce = (urls: ReadonlyArray<string>) => void;

/** /indexnow.txt: the key alone, or a 404 when there is none (and at /ne/indexnow.txt). */
export const indexNowKeyResponse = (request: Request, key = serverEnv.INDEXNOW_KEY): Promise<Response> =>
	textResponse(request, key ? INDEXNOW_KEY_PATH : [], "text/plain", () => key ?? "");

/**
 * Sends the addresses of the site's own host in one submission and says whether the endpoint
 * took them (200, or 202 while it checks the key). Addresses on another host are left out, as
 * the endpoint would refuse the whole submission (422). Never throws: a failure is logged.
 */
export async function submitIndexNow(
	urls: ReadonlyArray<string>,
	{
		key,
		siteUrl = clientEnv.VITE_SITE_URL,
		fetcher = indexNowFetch,
	}: { key: string; siteUrl?: string; fetcher?: Outbound | typeof fetch },
): Promise<boolean> {
	const site = new URL(siteUrl);
	const urlList = [...new Set(urls)].filter((url) => new URL(url).host === site.host).slice(0, MAX_URLS);
	if (urlList.length === 0) return false;
	try {
		const response = await fetcher(INDEXNOW_ENDPOINT, {
			method: "POST",
			headers: { "content-type": "application/json; charset=utf-8" },
			body: JSON.stringify({
				host: site.host,
				key,
				keyLocation: new URL(INDEXNOW_KEY_PATH, site).href,
				urlList,
			}),
		});
		await response.body?.cancel().catch(() => {});
		if (response.ok) return true;
		log("warn", "indexnow.refused", { status: response.status, urls: urlList.length });
		return false;
	} catch (error) {
		log("warn", "indexnow.failed", errorFields(error));
		return false;
	}
}

/**
 * The announcer a portfolio write gets from its server function: sends in the background when
 * `INDEXNOW_KEY` is set, does nothing otherwise. Tests leave it out.
 */
export const indexNow: Announce = (urls) => {
	const key = serverEnv.INDEXNOW_KEY;
	if (!key || urls.length === 0) return;
	void submitIndexNow(urls, { key });
};

/** Hands a write's changed addresses to the announcer, after its transaction committed (never inside it). */
export function announceAfter(announce: Announce | undefined, urls: ReadonlyArray<string>): void {
	if (announce && urls.length > 0) announce([...urls]);
}
