import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAuthFeatures } from "@/features/auth/load";
import { ChaalSignIn } from "@/features/chaal/auth/components/chaal-sign-in-page";
import { chaalHead } from "@/features/chaal/lib/brand";
import { CHAAL_PATHS } from "@/features/chaal/links";
import { redirectSearchSchema } from "@/lib/http/redirect";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/**
 * /app/chaal/sign-in: the shared sign-in form in Chaal's frame, back into Chaal
 * afterwards. A guest may sign in: their Lichess connection and preferences come along (0186).
 */
export const Route = createFileRoute("/_chaal/app/chaal/sign-in")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.session && !context.session.isAnonymous) {
			throw redirect({ href: localizeHref(search.redirect ?? CHAAL_PATHS.home) });
		}
	},
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => chaalHead(m.chaal_sign_in()),
	component: ChaalSignIn,
});
