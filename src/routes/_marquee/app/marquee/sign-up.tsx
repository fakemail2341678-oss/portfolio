import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAuthFeatures } from "@/features/auth/load";
import { MarqueeSignUp } from "@/features/marquee/auth/components/marquee-sign-up-page";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { MARQUEE_PATHS } from "@/features/marquee/links";
import { redirectSearchSchema } from "@/lib/http/redirect";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/** /app/marquee/sign-up: the shared registration form in Marquee's frame. A guest who signs up keeps what they saved (0186). */
export const Route = createFileRoute("/_marquee/app/marquee/sign-up")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.session && !context.session.isAnonymous) {
			throw redirect({ href: localizeHref(search.redirect ?? MARQUEE_PATHS.home) });
		}
	},
	// The Turnstile site key, when a captcha is configured.
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => marqueeHead(m.marquee_sign_up()),
	component: MarqueeSignUp,
});
