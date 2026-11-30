import { marqueeLinks } from "@/features/marquee/links";
import { m } from "@/paraglide/messages";
import { ButtonLink } from "../primitives/text-link";

/**
 * A case study's way into Marquee, for a project whose "App" field says `marquee`: Marquee
 * isn't an /apps app, so it has a link of its own, like Taskline's and Kharcha's
 * (decision 0340). Part of the marquee layer (strip-demo removes it with Marquee).
 */
export function MarqueeLink() {
	return (
		<ButtonLink {...marqueeLinks.home()} className="self-start" data-testid="case-try-marquee">
			{m.portfolio_case_try_app()}
		</ButtonLink>
	);
}
