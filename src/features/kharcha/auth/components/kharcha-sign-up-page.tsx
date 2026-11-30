import { getRouteApi } from "@tanstack/react-router";
import { ProductSignUpPage } from "@/features/auth/components/product-sign-up-page";
import { m } from "@/paraglide/messages";
import { KHARCHA_PATHS, kharchaLinks } from "../../links";
import { KharchaAuthFrame } from "../../shell/components/public-frame";

const route = getRouteApi("/_kharcha/app/kharcha/sign-up");

/**
 * Kharcha's sign-up: the core's product sign-up page (decision 0313) in Kharcha's frame. The
 * emailed link verifies the address and continues into Kharcha (the ?redirect= target, or its
 * home). A guest who signs up keeps the sample data (decision 0186).
 */
export function KharchaSignUp() {
	const search = route.useSearch();
	const { turnstileSiteKey } = route.useLoaderData();
	return (
		<KharchaAuthFrame>
			<ProductSignUpPage
				target={search.redirect ?? KHARCHA_PATHS.home}
				turnstileSiteKey={turnstileSiteKey}
				signIn={kharchaLinks.signIn(search.redirect)}
				signInLabel={m.kharcha_sign_in()}
			/>
		</KharchaAuthFrame>
	);
}
