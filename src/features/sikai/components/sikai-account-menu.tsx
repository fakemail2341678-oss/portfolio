import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/errors/error-page";
import { UserMenu } from "@/components/navigation/user-menu";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuthNavigation } from "@/features/auth/hooks/use-auth-actions";
import { authErrorMessage } from "@/features/auth/lib/errors";
import { useReturnTo } from "@/hooks/use-return-to";
import { useSession } from "@/hooks/use-session";
import { setGuestScope } from "@/lib/guests";
import { m } from "@/paraglide/messages";

/**
 * "Start as guest": a guest session (decision 0185) scoped to Sikai (0236), so it gets no other
 * section's samples and starts at once. Reading needs no session (owner, 2026-12-09, decision
 * 0449); the account is where the course keeps your place (0451). Rate limited per address. The
 * masthead shows it, and a card's foot when no one is signed in.
 */
export function StartGuestButton({ testId = "sikai-start-guest" }: { testId?: string }) {
	const [pending, setPending] = useState(false);
	const { refresh } = useAuthNavigation();
	const start = async () => {
		setPending(true);
		try {
			// Loaded on demand: most readers never press it.
			const { authClient } = await import("@/lib/auth-client");
			setGuestScope("sikai");
			const { error } = await authClient.signIn.anonymous();
			if (error) {
				toast.error(error.status === 429 ? m.sikai_start_rate_limited() : authErrorMessage(error));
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
		<Button size="sm" onClick={() => void start()} disabled={pending} aria-busy={pending} data-testid={testId}>
			{pending ? <Spinner aria-hidden /> : null}
			{pending ? (
				m.sikai_starting()
			) : (
				<>
					<span className="max-sm:hidden">{m.sikai_start_guest()}</span>
					<span className="sm:hidden">{m.sikai_start_guest_short()}</span>
				</>
			)}
		</Button>
	);
}

/**
 * The masthead's account: signed in (a guest too), the shared user menu, whose sign-out comes back
 * to the course; signed out, Log in (back to this page) and Start as guest.
 */
export function SikaiAccountMenu() {
	const session = useSession();
	const returnTo = useReturnTo();
	if (session) return <UserMenu signedOutTo="/dev/learn" />;
	return (
		<div className="flex items-center gap-1">
			<Button asChild variant="ghost" size="sm" className="max-sm:hidden">
				<Link to="/login" search={{ redirect: returnTo }} data-testid="sikai-log-in">
					{m.nav_login()}
				</Link>
			</Button>
			<StartGuestButton />
		</div>
	);
}
