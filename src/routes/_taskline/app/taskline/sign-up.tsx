import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAuthFeatures } from "@/features/auth/load";
import { TasklineSignUp } from "@/features/taskline/auth/components/taskline-sign-up-page";
import { tasklineHead } from "@/features/taskline/lib/brand";
import { TASKLINE_PATHS } from "@/features/taskline/links";
import { redirectSearchSchema } from "@/lib/http/redirect";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/** /app/taskline/sign-up: the shared registration form in Taskline's frame. A guest who signs up keeps their sandbox (0186). */
export const Route = createFileRoute("/_taskline/app/taskline/sign-up")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.session && !context.session.isAnonymous) {
			throw redirect({ href: localizeHref(search.redirect ?? TASKLINE_PATHS.home) });
		}
	},
	// The Turnstile site key, when a captcha is configured.
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => tasklineHead(m.taskline_sign_up()),
	component: TasklineSignUp,
});
