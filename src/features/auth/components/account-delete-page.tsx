import { useQueryClient } from "@tanstack/react-query";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Page, PageHeader } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/features/auth/components/auth-field";
import { authErrorMessage } from "@/features/auth/lib/errors";
import { authClient } from "@/lib/auth-client";
import { clearSavedPages } from "@/lib/pwa/browser";
import { refreshAuth } from "@/lib/session";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/**
 * Where the account-deletion email leads (decision 0129). Signed-in only (the
 * _authed layout sends others to log in and back); one more click sends the
 * emailed token to Better Auth, so opening the link alone (a mail scanner) deletes nothing.
 */

const route = getRouteApi("/_authed/account_/delete");

export function AccountDeletePage() {
	const { token } = route.useSearch();
	const { session } = route.useRouteContext();
	const router = useRouter();
	const queryClient = useQueryClient();
	const [error, setError] = useState<string>();
	const [pending, setPending] = useState(false);

	const confirm = async () => {
		if (!token) return;
		setPending(true);
		setError(undefined);
		const { error: failure } = await authClient.deleteUser({ token });
		if (failure) {
			setPending(false);
			return setError(authErrorMessage(failure));
		}
		toast.success(m.account_deleted_toast());
		// The account is gone, and with it the pages a section's worker saved for it (decision 0470).
		await clearSavedPages();
		await refreshAuth(queryClient);
		await router.navigate({ href: localizeHref("/"), replace: true });
	};

	return (
		<Page width="full" data-testid="delete-account-page">
			<PageHeader title={m.account_delete_page_title()} />
			{token ? (
				<>
					<p className="max-w-prose">{m.account_delete_page_body({ email: session.user.email })}</p>
					{error ? <FormMessage tone="error">{error}</FormMessage> : null}
					<div className="flex flex-wrap gap-2">
						<Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
							{m.account_delete_confirm()}
						</Button>
						<Button asChild variant="outline">
							<Link to="/account">{m.common_cancel()}</Link>
						</Button>
					</div>
				</>
			) : (
				<>
					<FormMessage tone="error">{m.account_delete_no_token()}</FormMessage>
					<Link to="/account" className="text-sm underline underline-offset-4">
						{m.account_title()}
					</Link>
				</>
			)}
		</Page>
	);
}
