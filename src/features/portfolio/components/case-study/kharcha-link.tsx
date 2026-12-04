import { kharchaLinks } from "@/features/kharcha/links";
import { m } from "@/paraglide/messages";
import { ButtonLink } from "../primitives/text-link";
import { TryDemoButton } from "./try-demo-button";

/**
 * A case study's ways into Kharcha, for a project whose "App" field says `kharcha` (the
 * Expenses app's projects became that, decision 0289): Kharcha isn't an /apps app, so it
 * has links of its own. "Try it with demo data" starts a guest scoped to Kharcha, who gets its
 * sample friends, group and expenses (Kharcha's `guest_scope`), and opens Home. Part of the
 * kharcha layer (strip-demo removes it with Kharcha).
 */
export function KharchaLink() {
	return (
		<>
			<ButtonLink {...kharchaLinks.landing()} className="self-start" data-testid="case-try-kharcha">
				{m.portfolio_case_try_app()}
			</ButtonLink>
			<TryDemoButton to={kharchaLinks.home()} scope="kharcha" data-testid="case-demo-kharcha" />
		</>
	);
}
