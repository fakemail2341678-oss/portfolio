import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/features/auth/components/login-page";
import { loadAuthFeatures } from "@/features/auth/load";
import { pageTitle } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_auth/login")({
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => ({ meta: [{ title: pageTitle(m.auth_login_title()) }] }),
	component: LoginPage,
});
