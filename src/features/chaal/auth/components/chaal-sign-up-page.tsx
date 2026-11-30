import { getRouteApi } from "@tanstack/react-router";
import { ProductSignUpPage } from "@/features/auth/components/product-sign-up-page";
import { m } from "@/paraglide/messages";
import { CHAAL_PATHS, chaalLinks } from "../../links";

const route = getRouteApi("/_chaal/app/chaal/sign-up");

/**
 * Chaal's sign-up: the core's product sign-up page (decision 0313) in Chaal's frame. The
 * emailed link verifies the address and continues into Chaal (the ?redirect= target, or its
 * home). A guest who signs up keeps what the guest had (0186).
 */
export function ChaalSignUp() {
	const search = route.useSearch();
	const { turnstileSiteKey } = route.useLoaderData();
	return (
		<ProductSignUpPage
			target={search.redirect ?? CHAAL_PATHS.home}
			turnstileSiteKey={turnstileSiteKey}
			signIn={chaalLinks.signIn(search.redirect)}
			signInLabel={m.chaal_sign_in()}
		/>
	);
}
