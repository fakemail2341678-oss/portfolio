import { createFileRoute, Link } from "@tanstack/react-router";
import { RegisterForm } from "@/features/auth/components/register-form";
import { loadAuthFeatures } from "@/features/auth/load";
import { pageTitle } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_auth/register")({
	// The Turnstile site key, when a captcha is configured.
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => ({ meta: [{ title: pageTitle(m.auth_register_title()) }] }),
	component: RegisterPage,
});

function RegisterPage() {
	const search = Route.useSearch();
	const { turnstileSiteKey } = Route.useLoaderData();
	return (
		<RegisterForm
			turnstileSiteKey={turnstileSiteKey}
			// The emailed link lands where the visitor was going, as the products' sign-up pages do.
			verifyPath={search.redirect ? `/verify-email?redirect=${encodeURIComponent(search.redirect)}` : undefined}
			signInLink={
				<Link to="/login" search={search} className="font-medium underline underline-offset-4">
					{m.auth_login_title()}
				</Link>
			}
		/>
	);
}
