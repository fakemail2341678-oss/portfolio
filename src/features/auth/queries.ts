import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { getAccountSecurity, getAuthFeatures, getSession, listMySessions, stopImpersonating } from "@/functions/auth";
import { FRESH } from "@/lib/query";
import { SESSION_STALE_MS } from "@/lib/session";
import { authKeys } from "./keys";

export { authKeys };

/**
 * The current session. Loaded once per SSR request and cached on the client for
 * a minute; sign-in/out/account changes call refreshAuth() to update it at once.
 * Client-side route guards read this for UX only; server functions always
 * re-check the session themselves (src/middleware/auth.ts).
 */
export const sessionQueryOptions = () =>
	queryOptions({ queryKey: authKeys.session, queryFn: () => getSession(), staleTime: SESSION_STALE_MS });

export const authFeaturesQueryOptions = () =>
	queryOptions({ queryKey: authKeys.features, queryFn: () => getAuthFeatures(), staleTime: Number.POSITIVE_INFINITY });

/**
 * The account page's sessions: fresh as a page's data, so hydration on a slow machine does not ask
 * again (decision 0306); ending a session invalidates it.
 */
export const accountSessionsQueryOptions = () =>
	queryOptions({ queryKey: authKeys.sessions, queryFn: () => listMySessions(), staleTime: FRESH.page });

/** Password, Google and two-factor state for the account page's security sections. */
export const accountSecurityQueryOptions = () =>
	queryOptions({ queryKey: authKeys.security, queryFn: () => getAccountSecurity(), staleTime: FRESH.page });

/** The auth feature's writes that go through the write hook (the rest are Better Auth's client). */
export const authMutations = {
	/** Ends an impersonated session (decision 0134): credentials, so it waits for the server (PLAN 15.6). */
	stopImpersonating: () =>
		mutationOptions({
			mutationKey: [...authKeys.all, "stop-impersonating"],
			mutationFn: () => stopImpersonating(),
		}),
};
