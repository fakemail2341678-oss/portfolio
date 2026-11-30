import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { loadAccount } from "@/features/auth/load";
import { MarqueeAccountPage } from "@/features/marquee/account/components/marquee-account-page";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { marqueeLinks } from "@/features/marquee/links";
import { m } from "@/paraglide/messages";

/**
 * /app/marquee/account (decision 0249): the account page's sections in Marquee's look.
 * A visitor signs in first; a guest has no account, so they go to sign-up. Noindex.
 */
export const Route = createFileRoute("/_marquee/app/marquee/account")({
	// ?emailChanged=1 is the callback after confirming a new email address.
	validateSearch: z.object({ emailChanged: z.literal(1).optional().catch(undefined) }),
	beforeLoad: ({ context, location }) => {
		if (!context.session) throw redirect(marqueeLinks.signIn(location.href));
		if (context.session.isAnonymous) throw redirect(marqueeLinks.signUp(location.href));
	},
	loader: ({ context }) => loadAccount(context.queryClient),
	head: () => marqueeHead(m.account_title()),
	component: MarqueeAccountPage,
});
