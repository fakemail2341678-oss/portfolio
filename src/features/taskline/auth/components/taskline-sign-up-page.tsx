import { getRouteApi } from "@tanstack/react-router";
import { ProductSignUpPage } from "@/features/auth/components/product-sign-up-page";
import { m } from "@/paraglide/messages";
import { TASKLINE_PATHS, tasklineLinks } from "../../links";
import { TasklineAuthFrame } from "../../shell/components/public-frame";

const route = getRouteApi("/_taskline/app/taskline/sign-up");

/**
 * Taskline's sign-up: the core's product sign-up page (decision 0313) in Taskline's frame. The
 * emailed link verifies the address and continues into Taskline (the ?redirect= target, or its
 * home). A guest who signs up keeps their sandbox (decision 0186).
 */
export function TasklineSignUp() {
	const search = route.useSearch();
	const { turnstileSiteKey } = route.useLoaderData();
	return (
		<TasklineAuthFrame>
			<ProductSignUpPage
				target={search.redirect ?? TASKLINE_PATHS.home}
				turnstileSiteKey={turnstileSiteKey}
				signIn={tasklineLinks.signIn(search.redirect)}
				signInLabel={m.taskline_sign_in()}
			/>
		</TasklineAuthFrame>
	);
}
