import { PlayIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuthNavigation } from "@/features/auth/hooks/use-auth-actions";
import { authErrorMessage } from "@/features/auth/lib/errors";
import { m } from "@/paraglide/messages";

/**
 * "Try it": starts a guest session (Better Auth's anonymous plugin, decision 0185) and
 * shows the app in place of its landing. The guest gets sample data in the page's
 * language. Rate limited per address (a guest is a user row).
 */
export function TryAppButton() {
	const [pending, setPending] = useState(false);
	const { refresh } = useAuthNavigation();
	const start = async () => {
		setPending(true);
		try {
			// Loaded on demand, like sign-out: most visitors never press it.
			const { authClient } = await import("@/lib/auth-client");
			const { error } = await authClient.signIn.anonymous();
			if (error) {
				// The limit is per address and per hour, not "a moment" (decision 0201).
				toast.error(error.status === 429 ? m.apps_try_rate_limited() : authErrorMessage(error));
				return;
			}
			await refresh();
		} catch (error) {
			// Offline, or the chunk didn't load: the button comes back to be pressed again.
			toast.error(errorMessage(error));
		} finally {
			setPending(false);
		}
	};
	return (
		<Button size="lg" onClick={() => void start()} disabled={pending} aria-busy={pending} data-testid="try-app">
			{/* The session and its sample rows take a moment: the button says so ("Starting…"). */}
			{pending ? <Spinner aria-hidden /> : <PlayIcon aria-hidden />}
			{pending ? m.apps_starting() : m.apps_try()}
		</Button>
	);
}
