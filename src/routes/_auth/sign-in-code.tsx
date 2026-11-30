import { createFileRoute } from "@tanstack/react-router";
import { SignInCodePage } from "@/features/auth/components/sign-in-code-page";
import { loadAuthFeatures } from "@/features/auth/load";
import { pageTitle } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_auth/sign-in-code")({
	// The Turnstile site key, when a captcha is configured.
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => ({ meta: [{ title: pageTitle(m.auth_otp_title()) }] }),
	component: SignInCodePage,
});
