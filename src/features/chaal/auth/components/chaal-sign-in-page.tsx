import { getRouteApi } from "@tanstack/react-router";
import { ProductSignInPage } from "@/features/auth/components/product-sign-in-page";
import { m } from "@/paraglide/messages";
import { CHAAL_PATHS, chaalLinks } from "../../links";

const route = getRouteApi("/_chaal/app/chaal/sign-in");

/**
 * Chaal's sign-in: the core's product sign-in page (decision 0313) in Chaal's frame and
 * type, landing back in Chaal (the ?redirect= target, or its home). Signing in from a guest
 * session keeps what the guest had: its Lichess connection and preferences (0186).
 */
export function ChaalSignIn() {
	const search = route.useSearch();
	const features = route.useLoaderData();
	return (
		<ProductSignInPage
			title={m.chaal_sign_in_title()}
			intro={m.chaal_sign_in_intro()}
			target={search.redirect ?? CHAAL_PATHS.home}
			google={features.google}
			signUp={chaalLinks.signUp(search.redirect)}
			signUpLabel={m.chaal_sign_up()}
			titleClassName="ch-display text-ch-title"
			mutedClassName="text-ch-muted"
		/>
	);
}
