import { getRouteApi } from "@tanstack/react-router";
import { ProductSignInPage } from "@/features/auth/components/product-sign-in-page";
import { m } from "@/paraglide/messages";
import { KHARCHA_PATHS, kharchaLinks } from "../../links";
import { KharchaAuthFrame } from "../../shell/components/public-frame";

const route = getRouteApi("/_kharcha/app/kharcha/sign-in");

/**
 * Kharcha's sign-in: the core's product sign-in page (decision 0313) in Kharcha's frame and
 * type, landing back in Kharcha (the ?redirect= target, or its home). Signing in from a guest
 * session keeps the sample data (decision 0186).
 */
export function KharchaSignIn() {
	const search = route.useSearch();
	const features = route.useLoaderData();
	return (
		<KharchaAuthFrame>
			<ProductSignInPage
				title={m.kharcha_sign_in_title()}
				intro={m.kharcha_sign_in_intro()}
				target={search.redirect ?? KHARCHA_PATHS.home}
				google={features.google}
				signUp={kharchaLinks.signUp(search.redirect)}
				signUpLabel={m.kharcha_sign_up()}
				titleClassName="kh-display text-kh-title"
			/>
		</KharchaAuthFrame>
	);
}
