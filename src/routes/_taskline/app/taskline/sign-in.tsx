import { createFileRoute, redirect } from "@tanstack/react-router";
import { loadAuthFeatures } from "@/features/auth/load";
import { TasklineSignIn } from "@/features/taskline/auth/components/taskline-sign-in-page";
import { tasklineHead } from "@/features/taskline/lib/brand";
import { TASKLINE_PATHS } from "@/features/taskline/links";
import { redirectSearchSchema } from "@/lib/http/redirect";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/**
 * /app/taskline/sign-in: the shared sign-in form in Taskline's frame, back into
 * Taskline afterwards. A guest may sign in: their sandbox comes along (0186).
 */
export const Route = createFileRoute("/_taskline/app/taskline/sign-in")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.session && !context.session.isAnonymous) {
			throw redirect({ href: localizeHref(search.redirect ?? TASKLINE_PATHS.home) });
		}
	},
	loader: ({ context }) => loadAuthFeatures(context.queryClient),
	head: () => tasklineHead(m.taskline_sign_in()),
	component: TasklineSignIn,
});
