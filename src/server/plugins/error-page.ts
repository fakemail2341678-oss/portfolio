/**
 * Nitro's error handler (decision 0308): when the server itself fails (the app's entry threw,
 * so no page of the app could be rendered) or Nitro has no route for a path, a browser asking
 * for a page gets the static 404 or 500 page in both languages instead of Nitro's JSON. Anything
 * else (an API client, another status) falls through to Nitro's own handler. The error is
 * logged by the `error` hook (./process-errors.ts) either way.
 */
import { defineErrorHandler, HTTPError } from "nitro";
import { STATIC_PAGE_CSP, STATIC_SECURITY_HEADERS } from "../../lib/http/csp";
import { type StaticStatus, staticErrorPage } from "../http/static-pages";

const statusOf = (error: unknown): number => (HTTPError.isError(error) && !error.unhandled ? error.status : 500);

export default defineErrorHandler((error, event) => {
	const status = statusOf(error);
	const page: StaticStatus | undefined = status === 404 ? 404 : status >= 500 ? 500 : undefined;
	const accepts = event.req.headers.get("accept") ?? "";
	if (!page || event.req.method !== "GET" || !accepts.includes("text/html")) return;
	return new Response(staticErrorPage(page), {
		status: page,
		headers: {
			...STATIC_SECURITY_HEADERS,
			"content-type": "text/html; charset=utf-8",
			"content-security-policy": STATIC_PAGE_CSP,
			"cache-control": "no-store",
		},
	});
});
