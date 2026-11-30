import { getRouteApi } from "@tanstack/react-router";
import { ProductSignInPage } from "@/features/auth/components/product-sign-in-page";
import { m } from "@/paraglide/messages";
import { MARQUEE_PATHS, marqueeLinks } from "../../links";

const route = getRouteApi("/_marquee/app/marquee/sign-in");

/**
 * Marquee's sign-in: the core's product sign-in page (decision 0313) in Marquee's frame and
 * type, landing back in Marquee (the ?redirect= target, or its home). Signing in from a guest
 * session keeps what the guest saved (0186).
 */
export function MarqueeSignIn() {
	const search = route.useSearch();
	const features = route.useLoaderData();
	return (
		<ProductSignInPage
			title={m.marquee_sign_in_title()}
			intro={m.marquee_sign_in_intro()}
			target={search.redirect ?? MARQUEE_PATHS.home}
			google={features.google}
			signUp={marqueeLinks.signUp(search.redirect)}
			signUpLabel={m.marquee_sign_up()}
			titleClassName="pd-display text-pd-head"
			mutedClassName="text-pd-muted"
		/>
	);
}
