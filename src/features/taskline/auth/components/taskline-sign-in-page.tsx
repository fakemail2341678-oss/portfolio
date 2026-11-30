import { getRouteApi } from "@tanstack/react-router";
import { ProductSignInPage } from "@/features/auth/components/product-sign-in-page";
import { m } from "@/paraglide/messages";
import { TASKLINE_PATHS, tasklineLinks } from "../../links";
import { TasklineAuthFrame } from "../../shell/components/public-frame";

const route = getRouteApi("/_taskline/app/taskline/sign-in");

/**
 * Taskline's sign-in: the core's product sign-in page (decision 0313) in Taskline's frame and
 * type, landing back in Taskline (the ?redirect= target, or its home). Signing in from a guest
 * session keeps the sandbox (decision 0186).
 */
export function TasklineSignIn() {
	const search = route.useSearch();
	const features = route.useLoaderData();
	return (
		<TasklineAuthFrame>
			<ProductSignInPage
				title={m.taskline_sign_in_title()}
				intro={m.taskline_sign_in_intro()}
				target={search.redirect ?? TASKLINE_PATHS.home}
				google={features.google}
				signUp={tasklineLinks.signUp(search.redirect)}
				signUpLabel={m.taskline_sign_up()}
			/>
		</TasklineAuthFrame>
	);
}
