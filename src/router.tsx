import type { QueryClient } from "@tanstack/react-query";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { getGlobalStartContext } from "@tanstack/react-start";
import { ErrorPage } from "./components/errors/error-page";
import { NotFoundPage } from "./components/errors/not-found-page";
import { PendingPage } from "./components/errors/pending-page";
import { rememberOverlayOrigins } from "./components/navigation/use-close-overlay";
import { getSession } from "./functions/auth";
import { parseSearch, stringifySearch } from "./lib/list/url";
import { traceNavigation } from "./lib/observability/sentry-client";
import { createQueryClient } from "./lib/query";
import { SESSION_KEY, type Session } from "./lib/session";
import { readPreferences } from "./lib/start/read-preferences";
import { createPreferencesStore, type PreferencesStore } from "./lib/stores/preferences";
import { deLocalizeUrl, localizeUrl } from "./paraglide/runtime";
import { routeTree } from "./routeTree.gen";

/** Available to every route's beforeLoad/loader via `context`. */
export type RouterContext = {
	queryClient: QueryClient;
	/** UI preferences (theme, sidebar, tables), seeded from cookies (src/lib/stores). */
	preferences: PreferencesStore;
	/** Filled by the root route's beforeLoad once auth exists (Phase 6). */
	session: Session | null;
};

export function getRouter() {
	// getRouter runs once per request on the server, so each request gets its own
	// cache and preferences store. Never make these module-level: a
	// shared server instance would leak one visitor's data into another's render.
	const queryClient = createQueryClient();
	// The session's key reads through the auth feature's function, so `useSession` (src/hooks),
	// which names no feature, keeps it fresh on focus and expiry (decision 0318).
	queryClient.setQueryDefaults(SESSION_KEY, { queryFn: () => getSession() });
	const preferences = createPreferencesStore(readPreferences());

	// learn:start router
	const router = createTanStackRouter({
		routeTree,
		context: { queryClient, preferences, session: null } satisfies RouterContext,
		// Per-request CSP nonce (security-headers middleware) for Start's inline scripts
		// and ScriptOnce. Only meaningful during SSR; undefined in the browser.
		ssr: { nonce: typeof window === "undefined" ? getGlobalStartContext()?.nonce : undefined },
		// Arrays in the URL are repeated keys (tags=a&tags=b), exactly what a plain GET
		// form submits, so filter URLs look the same with and without JavaScript.
		parseSearch,
		stringifySearch,
		scrollRestoration: true,
		defaultPreload: "intent",
		// Selected router state (useSearch, useLoaderData…) keeps its identity while unchanged, so
		// components reading the same search after a navigation don't re-render (and the
		// React Compiler's memoization holds). Selected values must be JSON-like (TypeScript checks).
		defaultStructuralSharing: true,
		// Let TanStack Query decide freshness for preloaded data.
		defaultPreloadStaleTime: 0,
		// A navigation answered within a second keeps the old page on screen (a list's next search keeps
		// its rows, `loadList`); past that the pending page shows, and then for half a second at least,
		// so it never flashes (decision 0306).
		defaultPendingMs: 1_000,
		defaultPendingMinMs: 500,
		// A new page cross-fades in where the browser has view transitions (app.css: 150 ms, none for
		// reduced motion). A new search on the same page doesn't: the screen would freeze while typing.
		defaultViewTransition: { types: ({ pathChanged }) => (pathChanged ? ["page"] : false) },
		defaultErrorComponent: ErrorPage,
		defaultNotFoundComponent: NotFoundPage,
		defaultPendingComponent: PendingPage,
		// Paraglide URL strategy: routes are defined once (unprefixed); /ne/... is
		// mapped onto them on the way in and re-prefixed on the way out.
		rewrite: {
			input: ({ url }) => deLocalizeUrl(url),
			output: ({ url }) => localizeUrl(url),
		},
	});

	// Official integration: dehydrates the QueryClient into the SSR stream,
	// hydrates it on the client and wraps the app in QueryClientProvider.
	setupRouterSsrQueryIntegration({ router, queryClient });
	// learn:end router

	// Navigation performance traces in the browser (only when Sentry is on).
	if (!router.isServer) traceNavigation(router);
	// Where each page was opened from: a dialog in the URL closes back to the page beneath it.
	if (!router.isServer) rememberOverlayOrigins(router);

	// TanStack DB isn't wired here (decision 0189): the pages that use it mount <DbScope>
	// (src/components/layout/db-scope.tsx), so its runtime stays out of every other page.
	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
