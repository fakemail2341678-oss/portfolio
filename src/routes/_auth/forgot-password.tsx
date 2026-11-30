import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordPage } from "@/features/auth/components/forgot-password-page";
import { loadAuthFeatures } from "@/features/auth/load";
import { pageTitle } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_auth/forgot-password")({
	// The Turnstile site key, when a captcha is configured.
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => ({ meta: [{ title: pageTitle(m.auth_forgot_title()) }] }),
	component: ForgotPasswordPage,
});
