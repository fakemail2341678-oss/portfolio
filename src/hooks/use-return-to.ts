import { useLocation } from "@tanstack/react-router";

/**
 * Where a "Log in" or "Sign up" link brings the user back to (its `redirect`): this page's path and
 * query, never its #hash. The server never sees the hash, so a link that kept it would differ
 * between the server's HTML and the browser's, a hydration error on any page opened at an anchor.
 */
export function useReturnTo(): string {
	return useLocation({ select: (location) => location.href.replace(/#.*$/, "") });
}
