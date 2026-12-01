import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useSession } from "@/hooks/use-session";
import { formatDate } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { useImportLocalProgress } from "../../library/hooks/use-viewer-session";
import { marqueeViewerQueryOptions } from "../../library/queries";
import { marqueeLinks } from "../../links";
import { useReturnTo } from "../hooks/use-return-to";

/**
 * Under the top mask for a guest (PLAN 12.5, "Guests"): the day their progress is deleted,
 * and Marquee's sign-up, which keeps it. The layout's loader read the date, so the line
 * renders on the server whole. It also brings in this browser's progress once a session exists.
 */
export function MarqueeGuestBanner() {
	useImportLocalProgress();
	const session = useSession();
	const guest = session?.isAnonymous === true;
	const { data: viewer } = useQuery({ ...marqueeViewerQueryOptions(), enabled: guest });
	const back = useReturnTo();
	if (!guest) return null;
	return (
		<aside aria-label={m.guest_banner_label()} className="bg-pd-ground-2 text-sm" data-testid="marquee-guest-banner">
			<p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6 lg:px-8">
				<span>
					{viewer?.guestDeletesAt
						? m.marquee_guest_banner({ date: formatDate(viewer.guestDeletesAt, { dateStyle: "long" }) })
						: m.marquee_guest_banner_soon()}
				</span>
				<Link {...marqueeLinks.signUp(back)} className="font-medium underline underline-offset-4">
					{m.marquee_guest_banner_action()}
				</Link>
			</p>
		</aside>
	);
}
