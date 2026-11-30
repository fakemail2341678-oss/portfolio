import { chaalLinks } from "@/features/chaal/links";
import { m } from "@/paraglide/messages";
import { ButtonLink } from "../primitives/text-link";

/**
 * A case study's way into Chaal, for a project whose "App" field says `chaal`: Chaal
 * isn't an /apps app, so it has a link of its own, like Taskline's and Kharcha's
 * (decision 0340). Part of the chaal layer (strip-demo removes it with Chaal).
 */
export function ChaalLink() {
	return (
		<ButtonLink {...chaalLinks.home()} className="self-start" data-testid="case-try-chaal">
			{m.portfolio_case_try_app()}
		</ButtonLink>
	);
}
