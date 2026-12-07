import "@tanstack/react-start/server-only";

/**
 * Answers a request whose path starts with "//" with a redirect to the same path under
 * one leading slash, or returns null for every other request (decision 0354). It runs
 * before Paraglide's middleware, which fills the path into its URL pattern and parses the
 * result again: there "//host/x" becomes another host, and its locale redirect would send
 * the browser off the site with the query (a reset link's token, say). The Location is a
 * path, so the browser stays on this origin.
 */
export function collapseLeadingSlashes(request: Request): Response | null {
	const url = new URL(request.url);
	if (!url.pathname.startsWith("//")) return null;
	const path = url.pathname.replace(/^\/+/, "/");
	return new Response(null, { status: 308, headers: { location: `${path}${url.search}` } });
}
