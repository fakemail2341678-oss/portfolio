import { useLocation } from "@tanstack/react-router";

/** Marquee's own sign-in and sign-up pages. */
export const AUTH_PAGES: ReadonlySet<string> = new Set(["/app/marquee/sign-in", "/app/marquee/sign-up"]);

/**
 * Where signing in or up comes back to: this page, or, from the sign-in and sign-up pages
 * themselves, the page they were to come back to (never themselves, nested).
 */
export function useReturnTo(): string | undefined {
	return useLocation({
		select: (location) => {
			if (!AUTH_PAGES.has(location.pathname)) return location.href;
			const { redirect } = location.search as { redirect?: unknown };
			return typeof redirect === "string" ? redirect : undefined;
		},
	});
}
