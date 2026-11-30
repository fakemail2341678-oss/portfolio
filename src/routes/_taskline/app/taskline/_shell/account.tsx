import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAccount } from "@/features/auth/load";
import { TasklineAccount } from "@/features/taskline/auth/components/taskline-account-page";
import { tasklineTitle } from "@/features/taskline/lib/brand";
import { tasklineLinks } from "@/features/taskline/links";
import { staticCrumb } from "@/lib/breadcrumbs";
import { m } from "@/paraglide/messages";

/** /app/taskline/account: the account page's sections inside Taskline. A guest has no account: they go to sign-up. */
export const Route = createFileRoute("/_taskline/app/taskline/_shell/account")({
	beforeLoad: ({ context, location }) => {
		if (context.session.isAnonymous) throw redirect(tasklineLinks.signUp(location.href));
	},
	loader: ({ context }) => loadAccount(context.queryClient),
	staticData: { breadcrumb: staticCrumb(m.nav_account) },
	head: () => ({ meta: [{ title: tasklineTitle(m.account_title()) }] }),
	component: TasklineAccount,
});
