import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { clearSavedPages } from "@/lib/pwa/browser";
import { forgetUnusedReads, refreshAuth } from "@/lib/session";
import { localizeHref } from "@/paraglide/runtime";

/**
 * Signs out, refreshes the cached auth state and the route guards, then goes to `signedOutTo`
 * (de-localized): the home page, or a section's own landing (Taskline's). Every shell's menu and
 * palette signs out through this (decision 0318).
 */
export function useSignOut({ signedOutTo = "/" }: { signedOutTo?: string } = {}) {
	const router = useRouter();
	const queryClient = useQueryClient();
	return async () => {
		// Loaded on demand: this hook is used by headers on every page, and the auth
		// client (about 11 kB gzip) is only needed once someone signs out.
		const { authClient } = await import("@/lib/auth-client");
		await authClient.signOut();
		// The pages a section's worker saved were theirs too (decision 0470).
		await clearSavedPages();
		await refreshAuth(queryClient);
		await router.navigate({ href: localizeHref(signedOutTo), replace: true });
		// The previous page's reads were the user's: none stays for whoever signs in next.
		forgetUnusedReads(queryClient);
	};
}
