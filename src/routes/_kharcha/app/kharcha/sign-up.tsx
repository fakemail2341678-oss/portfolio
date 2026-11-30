import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAuthFeatures } from "@/features/auth/load";
import { KharchaSignUp } from "@/features/kharcha/auth/components/kharcha-sign-up-page";
import { kharchaHead } from "@/features/kharcha/lib/brand";
import { KHARCHA_PATHS } from "@/features/kharcha/links";
import { redirectSearchSchema } from "@/lib/http/redirect";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/** /app/kharcha/sign-up: the shared registration form in Kharcha's frame. A guest who signs up keeps their sample data (0186). */
export const Route = createFileRoute("/_kharcha/app/kharcha/sign-up")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.session && !context.session.isAnonymous) {
			throw redirect({ href: localizeHref(search.redirect ?? KHARCHA_PATHS.home) });
		}
	},
	// The Turnstile site key, when a captcha is configured.
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => kharchaHead(m.kharcha_sign_up()),
	component: KharchaSignUp,
});
