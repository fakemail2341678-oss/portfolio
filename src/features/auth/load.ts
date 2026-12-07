import type { QueryClient } from "@tanstack/react-query";
import { ensureQuery } from "@/lib/query";

/*
 * The auth reads of route loaders. `queries.ts` is imported on demand, so a route file imports
 * this one and every auth server function stays out of the pages that don't call it (0194).
 */

/** The sign-in methods and Turnstile's site key, for the sign-in, sign-up and recovery pages. */
export const loadAuthFeatures = async (queryClient: QueryClient) =>
	ensureQuery(queryClient, (await import("./queries")).authFeaturesQueryOptions());

/** The account page's sessions and security sections. */
export const loadAccount = async (queryClient: QueryClient) => {
	const { accountSecurityQueryOptions, accountSessionsQueryOptions } = await import("./queries");
	await Promise.all([
		ensureQuery(queryClient, accountSessionsQueryOptions()),
		ensureQuery(queryClient, accountSecurityQueryOptions()),
	]);
};

/** The signed-in session (null when signed out), for the root route's `beforeLoad`. */
export const loadSession = async (queryClient: QueryClient) =>
	queryClient.query((await import("./queries")).sessionQueryOptions());
