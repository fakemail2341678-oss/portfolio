import { AUTH_KEY, SESSION_KEY } from "@/lib/session";

/**
 * Auth query keys. Kept apart from ./queries.ts (which imports the auth server
 * functions) so the global session-expiry middleware can use them without
 * pulling server function modules into src/start.ts. The first two are the shared
 * ones (src/lib/session.ts), which `useSession` and `refreshAuth` use.
 */
export const authKeys = {
	all: AUTH_KEY,
	session: SESSION_KEY,
	features: ["auth", "features"] as const,
	sessions: ["auth", "sessions"] as const,
	security: ["auth", "security"] as const,
};
