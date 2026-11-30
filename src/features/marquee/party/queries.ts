import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	claimMarqueeParty,
	createMarqueeParty,
	joinMarqueeParty,
	setMarqueePartySource,
	stopMarqueeParty,
} from "@/functions/marquee/party";
import { getMarqueeParty } from "@/functions/marquee/watch";
import type { Locale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../keys";

/** A party's page (decision 0243): this viewer's resume and cap are in it, and the room moves on from the first read. */
export const marqueePartyQueryOptions = (locale: Locale, code: string) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.party(locale, code),
		queryFn: () => getMarqueeParty({ data: { code, locale } }),
		staleTime: 0,
		gcTime: 60_000,
	});

type DataOf<F extends (input: { data: never }) => unknown> = Parameters<F>[0]["data"];

/**
 * A party's writes (decision 0333), run by the write engine. None shows before the server
 * answers (PLAN 15.6): a room has other people in it, so what it holds is the server's to
 * say. Leaving is sent as the page goes away, with the playback's reports (the room hook).
 */
export const marqueePartyMutations = {
	create: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof createMarqueeParty>) => createMarqueeParty({ data }) }),
	join: () => mutationOptions({ mutationFn: (data: DataOf<typeof joinMarqueeParty>) => joinMarqueeParty({ data }) }),
	setSource: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof setMarqueePartySource>) => setMarqueePartySource({ data }) }),
	stop: () => mutationOptions({ mutationFn: (code: string) => stopMarqueeParty({ data: { code } }) }),
	claim: () => mutationOptions({ mutationFn: (code: string) => claimMarqueeParty({ data: { code } }) }),
};
