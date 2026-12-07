import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "@/components/errors/error-page";
import { authErrorMessage } from "@/features/auth/lib/errors";
import { useSession } from "@/hooks/use-session";
import { setGuestScope } from "@/lib/guests";
import { refreshAuth } from "@/lib/session";
import { m } from "@/paraglide/messages";

/**
 * Makes sure there's a session before a personal write (saving an analysis, Task 75): true
 * when there is one, after starting a guest scoped to Chaal if needed (`guest_scope`, which
 * seeds nothing). A guest's saved work moves to the account it signs up or in as
 * (src/server/chaal/guest-data.ts).
 */
export function useEnsureChaalSession() {
	const queryClient = useQueryClient();
	const session = useSession();
	return async (): Promise<boolean> => {
		if (session) return true;
		try {
			const { authClient } = await import("@/lib/auth-client");
			setGuestScope("chaal");
			const { error } = await authClient.signIn.anonymous();
			if (error) {
				toast.error(error.status === 429 ? m.chaal_guest_rate_limited() : authErrorMessage(error));
				return false;
			}
			await refreshAuth(queryClient);
			return true;
		} catch (error) {
			// The code or the network failed: no session, said as a refusal is.
			toast.error(errorMessage(error));
			return false;
		}
	};
}
