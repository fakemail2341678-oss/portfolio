import type { QueryClient } from "@tanstack/react-query";
// biome-ignore lint/style/noRestrictedImports: a type only, erased at build: the standard allows it, the lint rule cannot tell
import type { Permission } from "@/features/rbac/lib/permissions";

/** Better Auth's admin flag ("admin" holds every permission; see decision 0094). */
export type Role = "user" | "admin";

/** The signed-in user as the app reads them from the session. */
export type SessionUser = {
	id: string;
	email: string;
	name: string;
	role: Role;
	twoFactorEnabled: boolean;
};

/**
 * Session shape shared by the router context and server middleware. `permissions`
 * is resolved on the server for every request (roles can change at any time);
 * the browser uses it only to show or hide UI.
 */
export type Session = {
	user: SessionUser;
	permissions: Permission[];
	/**
	 * Set when AUTH_REQUIRE_ADMIN_2FA is on and this user holds admin permissions
	 * without two-factor turned on. `permissions` is then empty until they set it up
	 * (decision 0126).
	 */
	twoFactorRequired?: true;
	/**
	 * Set on a session an admin opened as this user (impersonation, decision
	 * 0134): the admin's user id. The app shows a banner with a way back.
	 */
	impersonatedBy?: string;
	/**
	 * Set on a guest session (Better Auth's anonymous plugin, decision 0185): a
	 * visitor trying the apps without an account. `permissions` is always empty,
	 * the account pages are closed to them, and signing up or in keeps their data.
	 */
	isAnonymous?: true;
};

/**
 * A signed-in caller as a product's services see them (decision 0312: Taskline's and
 * Kharcha's gates each built this): their id, whether they are a guest, and their
 * permissions. Which rows they may touch is the product's resolvers' question.
 */
export type SessionCaller = { id: string; isGuest: boolean; permissions: ReadonlyArray<string> };

/** The caller of a session, for a product's `require<Product>User`. */
export const sessionCaller = (session: Session): SessionCaller => ({
	id: session.user.id,
	isGuest: session.isAnonymous === true,
	permissions: session.permissions,
});

/** The first part of every auth query's key (`authKeys`, features/auth/keys.ts): what `refreshAuth` drops. */
export const AUTH_KEY = ["auth"] as const;

/**
 * The session's query key. The root's `beforeLoad` puts the session there on every request
 * (`sessionQueryOptions`, features/auth/queries.ts), and `useSession` (src/hooks) reads it
 * there, so shared code needs no feature to know who is signed in (decision 0318).
 */
export const SESSION_KEY = ["auth", "session"] as const;

/** How long a read session stays fresh in the browser: a minute, and every navigation reads it again. */
export const SESSION_STALE_MS = 60_000;

/**
 * Drop cached auth state after sign-in, sign-out or account changes: what a page shows is read
 * again now, the rest when it is next read (the root's `beforeLoad` reads the session on the next
 * navigation). Not `refetchType: "all"`: a query the server rendered and no component reads has no
 * `queryFn` in the browser, and refetching it threw "Missing queryFn" (decision 0306).
 */
export const refreshAuth = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: AUTH_KEY });

/**
 * Forget every cached read no component on screen uses, when who is signed in changes (signing
 * out, signing in). Loaders read with `staleTime: "static"` (`ensureQuery`), so the last user's
 * rows would otherwise be served again from memory to whoever signs in next in the same tab;
 * many keys (an admin list's) don't name the user. What is on screen is kept, so it doesn't
 * suspend while the page changes, and goes the next time. So is a read still on its way: with no
 * observer it is the new page's, suspended on it, and removing it cancelled the read under the
 * page, which then showed React's CancelledError (Firefox, after signing out: decision 0407).
 */
export const forgetUnusedReads = (queryClient: QueryClient) =>
	queryClient.removeQueries({
		predicate: (query) => query.getObserversCount() === 0 && query.state.fetchStatus === "idle",
	});

/** True when `granted` contains every one of `required`. */
export const hasAll = (granted: ReadonlyArray<string>, required: ReadonlyArray<Permission>) =>
	required.every((permission) => granted.includes(permission));

/**
 * True when the permissions open the admin area: any one is enough. A session's permissions are
 * the catalog's only (`permissionsForUser` drops a role's unknown ones), so holding any is the test.
 */
export const canEnterAdmin = (granted: ReadonlyArray<string>) => granted.length > 0;

/**
 * Where signing in lands when no `?redirect=` names a page (decision 0396): the admin for someone
 * who may enter it (or must turn on two-factor to, decision 0126), the apps for everyone else.
 */
export const landingAfterSignIn = (session: Session | null) =>
	session && (canEnterAdmin(session.permissions) || session.twoFactorRequired) ? "/admin" : "/apps";
