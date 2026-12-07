import { getRouteApi } from "@tanstack/react-router";
import { ProductSignUpPage } from "@/features/auth/components/product-sign-up-page";
import { m } from "@/paraglide/messages";
import { MARQUEE_PATHS, marqueeLinks } from "../../links";

const route = getRouteApi("/_marquee/app/marquee/sign-up");

/**
 * Marquee's sign-up: the core's product sign-up page (decision 0313) in Marquee's frame. The
 * emailed link verifies the address and continues into Marquee (the ?redirect= target, or its
 * home). A guest who signs up keeps what they saved (0186).
 */
export function MarqueeSignUp() {
	const search = route.useSearch();
	const { turnstileSiteKey } = route.useLoaderData();
	return (
		<ProductSignUpPage
			target={search.redirect ?? MARQUEE_PATHS.home}
			turnstileSiteKey={turnstileSiteKey}
			signIn={marqueeLinks.signIn(search.redirect)}
			signInLabel={m.marquee_sign_in()}
		/>
	);
}
