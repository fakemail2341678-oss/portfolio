import "@tanstack/react-start/server-only";

import { SERVER_FN_BASE } from "./server-fn-path";

/** Paths the router never renders as pages: server functions and API routes keep their own forms. */
const NOT_PAGES = [SERVER_FN_BASE, "/api/"];

/** The home pages: "/" in English and "/ne/" in Nepali, each ending in its slash. */
const NEPALI_ROOT = "/ne/";

/**
 * Answers a page request whose path isn't in its canonical form with one permanent redirect
 * (308) to that form, or returns null (decision 0494). The form is the one the router renders
 * and every canonical and hreflang names: no trailing slash ("/work/" to "/work", "/ne/work/"
 * to "/ne/work"), except the two home pages ("/ne" to "/ne/"). The router and Paraglide make
 * the same correction, but always with a 307, which search engines read as temporary. The
 * query is kept. GET and HEAD only; src/server.ts runs it after `collapseLeadingSlashes`.
 */
export function redirectToCanonicalPath(request: Request): Response | null {
	if (request.method !== "GET" && request.method !== "HEAD") return null;
	const url = new URL(request.url);
	const path = url.pathname;
	if (NOT_PAGES.some((prefix) => path.startsWith(prefix))) return null;
	const trimmed = path.replace(/\/+$/, "");
	const canonical = trimmed === "" ? "/" : trimmed === "/ne" ? NEPALI_ROOT : trimmed;
	if (canonical === path) return null;
	return new Response(null, { status: 308, headers: { location: `${canonical}${url.search}` } });
}
