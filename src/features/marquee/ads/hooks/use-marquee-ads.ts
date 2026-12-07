import { useQuery } from "@tanstack/react-query";
import { useBlocker, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { sessionQueryOptions } from "@/features/auth/queries";
import { adsConfigured, adsLoaded, loadAds, removeAds } from "@/lib/ads/monetag";
import { usePreferences } from "@/lib/stores/use-stores";
import { localizeHref } from "@/paraglide/runtime";
import { marqueeViewerQueryOptions } from "../../library/queries";
import { marqueeAdsQueryOptions } from "../../queries";
import { isMarqueeAdPath } from "../lib/pages";

/**
 * Ads in Marquee (decision 0301), from its layout:
 * - on the pages `isMarqueeAdPath` names, once the visitor has accepted the consent banner,
 *   and never for a kids' profile (switching to one takes them away, push included);
 * - never while the admin's switch is off (decision 0347): turning it off takes them away too;
 * - leaving an ad page for one without ads (the player, a party, a form, another section)
 *   is a full page load, so no ad script follows the visitor there.
 */
export function useMarqueeAds() {
	const router = useRouter();
	const pathname = useLocation({ select: (location) => location.pathname });
	const consent = usePreferences((preferences) => preferences.analyticsConsent);
	const { data: session } = useQuery({ ...sessionQueryOptions(), enabled: adsConfigured });
	const { data: viewer } = useQuery({ ...marqueeViewerQueryOptions(), enabled: adsConfigured && Boolean(session) });
	const kids = viewer?.profile?.kids === true;
	// A session whose profile isn't known may be a kids' one: no ads until it is.
	const unknown = Boolean(session) && !viewer;
	// useQuery: the layout's loader read it; a failed read leaves the env's choice, which useSuspenseQuery would turn into the page's error.
	const { data: switchedOn } = useQuery(marqueeAdsQueryOptions());
	const off = switchedOn === false;

	useEffect(() => {
		if (!adsConfigured) return;
		if (kids || off) {
			void removeAds();
			return;
		}
		if (!unknown && consent === "granted" && isMarqueeAdPath(pathname)) loadAds();
	}, [consent, kids, unknown, off, pathname]);

	useBlocker({
		shouldBlockFn: ({ next }) => {
			if (!adsLoaded() || isMarqueeAdPath(next.pathname)) return false;
			const search = router.options.stringifySearch(next.search);
			window.location.assign(localizeHref(`${next.pathname}${search}`));
			return true;
		},
		enableBeforeUnload: false,
	});
}
