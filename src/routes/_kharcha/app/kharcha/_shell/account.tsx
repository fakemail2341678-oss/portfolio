import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAccount } from "@/features/auth/load";
import { KharchaAccount } from "@/features/kharcha/auth/components/kharcha-account-page";
import { kharchaHead } from "@/features/kharcha/lib/brand";
import { kharchaLinks } from "@/features/kharcha/links";
import { m } from "@/paraglide/messages";

/** /app/kharcha/account: the account page's sections inside Kharcha. A guest has no account: they go to sign-up. */
export const Route = createFileRoute("/_kharcha/app/kharcha/_shell/account")({
	beforeLoad: ({ context, location }) => {
		if (context.session.isAnonymous) throw redirect(kharchaLinks.signUp(location.href));
	},
	loader: ({ context }) => loadAccount(context.queryClient),
	head: () => kharchaHead(m.account_title()),
	component: KharchaAccount,
});
