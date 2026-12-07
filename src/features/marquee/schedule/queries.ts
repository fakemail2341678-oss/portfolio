import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { getMarqueeFollowing, getMarqueeInbox, setMarqueeInboxRead } from "@/functions/marquee/alerts";
import { getMarqueeAnimeWeek } from "@/functions/marquee/schedule";
import type { Locale } from "@/paraglide/runtime";
import { marqueeKeys, marqueeLibraryKeys } from "../keys";

/**
 * The alerts' and the schedule's reads (decision 0241). The layout loads the bell's for a
 * session; the schedule page loads anime for everyone and the followed series for a session.
 */

export const marqueeInboxQueryOptions = (locale: Locale) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.inbox(locale),
		queryFn: () => getMarqueeInbox({ data: { locale } }),
		staleTime: 60_000,
	});

export const marqueeFollowingQueryOptions = (locale: Locale) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.following(locale),
		queryFn: () => getMarqueeFollowing({ data: { locale } }),
		staleTime: 60_000,
	});

export const marqueeAnimeWeekQueryOptions = (locale: Locale) =>
	queryOptions({
		queryKey: marqueeKeys.animeWeek(locale),
		queryFn: () => getMarqueeAnimeWeek({ data: { locale } }),
		staleTime: 60_000,
	});

/**
 * The bell's write (decision 0333), run by the write engine over its collection: the alerts
 * it showed marked read, which sent again marks nothing more.
 */
export const marqueeScheduleMutations = {
	setInboxRead: () => mutationOptions({ mutationFn: (ids: string[]) => setMarqueeInboxRead({ data: { ids } }) }),
};
