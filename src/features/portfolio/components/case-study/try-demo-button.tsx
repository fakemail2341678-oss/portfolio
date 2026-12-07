import { useQueryClient } from "@tanstack/react-query";
import { type LinkOptions, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { setGuestScope } from "@/lib/guests";
import { forgetUnusedReads, refreshAuth } from "@/lib/session";
import { m } from "@/paraglide/messages";

type TryDemoButtonProps = {
	/** Where the demo opens: a page that shows the sample rows. */
	to: LinkOptions;
	/** The section whose samples a new guest gets (`guest_scope`, decision 0236); unset: every unscoped owner's. */
	scope?: string;
	/** For someone already signed in (an account, or a guest started elsewhere): makes sure the samples exist. */
	prepare?: () => Promise<unknown>;
	"data-testid"?: string;
};

/**
 * "Try it with demo data", beside "Try the live app" (which opens the product as the visitor is: its
 * landing, or their own, maybe empty, space). This one always ends on sample rows: a visitor becomes a
 * guest seeded in the page's language (decision 0186), and someone already signed in gets `prepare`
 * (Taskline's sandbox). The portfolio reads no session (`session: "skip"`), so it asks on the click.
 */
export function TryDemoButton({ to, scope, prepare, "data-testid": testId }: TryDemoButtonProps) {
	const [pending, setPending] = useState(false);
	const router = useRouter();
	const queryClient = useQueryClient();
	const start = async () => {
		setPending(true);
		try {
			// Loaded on demand, like the products' own "Try" buttons: most readers never press it.
			const { authClient } = await import("@/lib/auth-client");
			const { data: session } = await authClient.getSession();
			if (session) {
				await prepare?.();
			} else {
				if (scope) setGuestScope(scope);
				const { error } = await authClient.signIn.anonymous();
				if (error) {
					toast.error(error.status === 429 ? m.portfolio_case_try_demo_limited() : m.portfolio_case_try_demo_failed());
					return;
				}
				// Nothing read for nobody is served to the new guest.
				forgetUnusedReads(queryClient);
			}
			await refreshAuth(queryClient);
			await router.navigate(to);
		} catch {
			toast.error(m.portfolio_case_try_demo_failed());
		} finally {
			setPending(false);
		}
	};
	return (
		<button
			type="button"
			onClick={() => void start()}
			disabled={pending}
			aria-busy={pending}
			className="hm-button self-start disabled:opacity-70"
			data-testid={testId}
		>
			{pending ? m.portfolio_case_try_demo_starting() : m.portfolio_case_try_demo()}
		</button>
	);
}
