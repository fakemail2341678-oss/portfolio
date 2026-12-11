import "@tanstack/react-start/server-only";

/** Where server functions are called: `/_serverFn/<id>`. */
export const SERVER_FN_BASE = "/_serverFn/";

/**
 * Answers a call to the server functions' base with no function id (`/_serverFn/`,
 * `/_serverFn//x`) with a 404, or returns null for every other request (decision 0405).
 * TanStack Start throws a plain Error for it before any middleware runs, so the request
 * answered 500 and reached Sentry as a crash; ZAP's baseline (G36) found it.
 */
export function refuseEmptyServerFnId(request: Request): Response | null {
	const { pathname } = new URL(request.url);
	if (!pathname.startsWith(SERVER_FN_BASE) || pathname.slice(SERVER_FN_BASE.length).split("/")[0]) return null;
	return new Response(null, { status: 404 });
}
