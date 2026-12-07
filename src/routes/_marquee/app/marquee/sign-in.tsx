import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAuthFeatures } from "@/features/auth/load";
import { MarqueeSignIn } from "@/features/marquee/auth/components/marquee-sign-in-page";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { MARQUEE_PATHS } from "@/features/marquee/links";
import { redirectSearchSchema } from "@/lib/http/redirect";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/**
 * /app/marquee/sign-in: the shared sign-in form in Marquee's frame, back into Marquee
 * afterwards. A guest may sign in: what they saved comes along (0186).
 */
export const Route = createFileRoute("/_marquee/app/marquee/sign-in")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.session && !context.session.isAnonymous) {
			throw redirect({ href: localizeHref(search.redirect ?? MARQUEE_PATHS.home) });
		}
	},
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => marqueeHead(m.marquee_sign_in()),
	component: MarqueeSignIn,
});
