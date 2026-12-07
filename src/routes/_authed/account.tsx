import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AccountPage } from "@/features/auth/components/account-page";
import { loadAccount } from "@/features/auth/load";
import { pageTitle } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_authed/account")({
	// ?emailChanged=1 is the callback after confirming a new email address;
	// ?twoFactor=required comes from the admin area when it needs two-factor first (0126).
	validateSearch: z.object({
		emailChanged: z.literal(1).optional().catch(undefined),
		twoFactor: z.literal("required").optional().catch(undefined),
	}),
	loader: ({ context }) => loadAccount(context.queryClient),
	head: () => ({ meta: [{ title: pageTitle(m.account_title()) }] }),
	component: AccountRoute,
});

function AccountRoute() {
	const { session } = Route.useRouteContext();
	const { emailChanged, twoFactor } = Route.useSearch();
	return (
		<AccountPage
			user={session.user}
			signedOutTo="/login"
			emailChanged={emailChanged === 1}
			twoFactorRequested={twoFactor === "required"}
		/>
	);
}
