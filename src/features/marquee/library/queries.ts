import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	deleteMarqueeHistory,
	getMarqueeContinue,
	getMarqueeForYou,
	getMarqueeHistory,
	getMarqueeLibrary,
	getMarqueeSaved,
	getMarqueeTitleProgress,
	getMarqueeViewer,
	importMarqueeProgress,
	rateMarqueeTitle,
	removeMarqueeContinue,
	removeMarqueeHistory,
	rewatchMarqueeTitle,
	setMarqueeListed,
	setMarqueePersonFavourite,
	setMarqueeWatched,
} from "@/functions/marquee/library";
import { getMarqueeProfiles } from "@/functions/marquee/profiles";
import { getMarqueeWatch } from "@/functions/marquee/watch";
import type { Locale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../keys";
import type { LibraryQuery, MarqueeType } from "../search";

/**
 * The viewer's reads (decision 0236). Loaders import this with `await import()` (0194)
 * and ask only when there's a session; without one, the page reads the browser's own
 * progress after it mounts.
 */

export const marqueeViewerQueryOptions = () =>
	queryOptions({ queryKey: marqueeLibraryKeys.viewer(), queryFn: () => getMarqueeViewer(), staleTime: 5 * 60_000 });

export const marqueeContinueQueryOptions = (locale: Locale) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.continue(locale),
		queryFn: () => getMarqueeContinue({ data: { locale } }),
		staleTime: 30_000,
	});

export const marqueeTitleProgressQueryOptions = (locale: Locale, media: "movie" | "tv", id: number) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.title(locale, media, id),
		queryFn: () => getMarqueeTitleProgress({ data: { locale, media, id } }),
		staleTime: 30_000,
	});

/** The watch page: catalogue data plus this viewer's resume, so never shared between viewers. */
export const marqueeWatchQueryOptions = (
	locale: Locale,
	type: MarqueeType,
	id: number,
	season: number | undefined,
	episode: number | undefined,
) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.watch(locale, type, id, season, episode),
		queryFn: () =>
			getMarqueeWatch({
				data: {
					type,
					id,
					locale,
					...(season === undefined ? {} : { season }),
					...(episode === undefined ? {} : { episode }),
				},
			}),
		// A resume read once is enough: the page itself moves on from there.
		staleTime: 0,
		gcTime: 60_000,
	});

/** What the profile saved: the layout reads it for a session, and every button reads it from there. */
export const marqueeSavedQueryOptions = () =>
	queryOptions({ queryKey: marqueeLibraryKeys.saved(), queryFn: () => getMarqueeSaved(), staleTime: 60_000 });

export const marqueeShelfQueryOptions = (locale: Locale, tab: "list" | "favourites", query: LibraryQuery) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.shelf(locale, tab, query),
		queryFn: () => getMarqueeLibrary({ data: { tab, locale, ...query } }),
		staleTime: 30_000,
	});

export const marqueeHistoryQueryOptions = (locale: Locale, page: number) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.history(locale, page),
		queryFn: () => getMarqueeHistory({ data: { locale, page } }),
		staleTime: 30_000,
	});

export const marqueeForYouQueryOptions = (locale: Locale) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.forYou(locale),
		queryFn: () => getMarqueeForYou({ data: { locale } }),
		staleTime: 5 * 60_000,
	});

export const marqueeProfilesQueryOptions = (locale: Locale) =>
	queryOptions({
		queryKey: marqueeLibraryKeys.profiles(locale),
		queryFn: () => getMarqueeProfiles({ data: { locale } }),
		staleTime: 30_000,
	});

type DataOf<F extends (input: { data: never }) => unknown> = Parameters<F>[0]["data"];

/**
 * The library's writes, run by the write engine (useCrudMutation, decision 0333) over the
 * collections of ./collection.ts. Each is safe to send again: a list, a ♥, a rating and a
 * mark set a state, and a Remove or Clear sent after it landed finds nothing more to take.
 */
export const marqueeLibraryMutations = {
	/** + My List or ♥ on a title, or off. */
	setListed: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof setMarqueeListed>) => setMarqueeListed({ data }) }),
	/** ♥ on a person, or off. */
	setPersonFavourite: () =>
		mutationOptions({
			mutationFn: (data: DataOf<typeof setMarqueePersonFavourite>) => setMarqueePersonFavourite({ data }),
		}),
	/** Like, Not for me, or neither. */
	rate: () => mutationOptions({ mutationFn: (data: DataOf<typeof rateMarqueeTitle>) => rateMarqueeTitle({ data }) }),
	/** A movie, a series, a season or an episode marked watched or not. */
	setWatched: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof setMarqueeWatched>) => setMarqueeWatched({ data }) }),
	/** A title off Continue watching (its progress stays). */
	removeContinue: () =>
		mutationOptions({
			mutationFn: (data: DataOf<typeof removeMarqueeContinue> & { label: string }) =>
				removeMarqueeContinue({ data: { media: data.media, id: data.id } }),
		}),
	/** Rewatch: the title's progress starts over (the watch page it opens reads it). */
	rewatch: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof rewatchMarqueeTitle>) => rewatchMarqueeTitle({ data }) }),
	/** The browser's progress from before the session, once (newer entries win, so a repeat changes nothing). */
	importProgress: () =>
		mutationOptions({ mutationFn: (data: DataOf<typeof importMarqueeProgress>) => importMarqueeProgress({ data }) }),
	/** One title's day out of History. */
	removeHistory: () =>
		mutationOptions({
			mutationFn: (data: DataOf<typeof removeMarqueeHistory> & { label: string }) =>
				removeMarqueeHistory({ data: { media: data.media, id: data.id, day: data.day } }),
		}),
	/** History cleared, and Continue watching with it. */
	deleteHistory: () => mutationOptions({ mutationFn: () => deleteMarqueeHistory() }),
};
