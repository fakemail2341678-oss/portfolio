/**
 * Sections that never read the session (the portfolio) skip looking it up:
 *
 *   staticData: { session: "skip" }
 *
 * When any matched route sets it, the root `beforeLoad` puts `session: null` in
 * the context without a lookup, and `useSession()` (features/auth) doesn't fetch it
 * after hydration either (decisions 0161, 0306). Server functions still check the session themselves.
 */
export type SessionScope = "skip";

declare module "@tanstack/react-router" {
	interface StaticDataRouteOption {
		/** "skip": this section never reads the session, so nothing looks it up. */
		session?: SessionScope;
	}
}

/** True when a matched route skips the session. */
export const skipsSession = (matches: ReadonlyArray<{ staticData: { session?: SessionScope | undefined } }>): boolean =>
	matches.some((match) => match.staticData.session === "skip");
