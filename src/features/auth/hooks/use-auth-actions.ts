import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import {
	forgetUnusedReads,
	landingAfterSignIn,
	refreshAuth,
	SESSION_KEY,
	SESSION_STALE_MS,
	type Session,
} from "@/lib/session";
import { localizeHref } from "@/paraglide/runtime";

/**
 * After Better Auth changes the session cookie (sign in, account changes), refresh cached
 * auth state and re-run route guards, then go to `to` (a validated same-site path).
 * Signing out is `useSignOut` (src/hooks/use-sign-out.ts), which every shell's menu uses.
 */
export function useAuthNavigation() {
	const router = useRouter();
	const queryClient = useQueryClient();

	const refresh = async () => {
		await refreshAuth(queryClient);
		await router.invalidate();
	};

	return {
		refresh,
		/**
		 * After signing in (with two-factor too). `to` is de-localized (e.g. "/account"); the
		 * router re-prefixes it. Without one, the new session picks the landing (`landingAfterSignIn`).
		 * A guest who signed in keeps their data (decision 0186).
		 */
		afterSignIn: async (to?: string) => {
			await claimGuestDataQuietly();
			// Nothing read before (a guest's, or a user's who left without signing out) is served to this one.
			forgetUnusedReads(queryClient);
			await refreshAuth(queryClient);
			// The root's beforeLoad reads the session on the navigation anyway: this read is the one it reuses.
			const target =
				to ??
				landingAfterSignIn(
					await queryClient.query<Session | null>({ queryKey: SESSION_KEY, staleTime: SESSION_STALE_MS }),
				);
			await router.navigate({ href: localizeHref(target), replace: true });
		},
	};
}

/**
 * Moves this browser's guest data to the account just signed in to (src/functions/guests.ts).
 * Loaded on demand like the auth client. A failure never blocks signing in: the guest
 * stays until the next try or the weekly cleanup.
 */
export async function claimGuestDataQuietly(): Promise<void> {
	try {
		const { claimGuestData } = await import("@/functions/guests");
		await claimGuestData();
	} catch {
		// Nothing to undo: the sign-in itself succeeded.
	}
}

/** A localized absolute path for Better Auth callbackURL / redirectTo options. */
export const localizedPath = (path: string) => localizeHref(path);

/**
 * The localized landing of a verification link, marked `verified=1`: a link opened in
 * another browser verifies the address without signing it in (decision 0354), and the
 * page then asks it to log in. Better Auth adds `error` when the link fails.
 */
export function verifyLanding(path: string): string {
	const url = new URL(path, "http://landing.invalid");
	url.searchParams.set("verified", "1");
	return localizedPath(`${url.pathname}${url.search}`);
}
