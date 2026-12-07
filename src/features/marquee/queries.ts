import { queryOptions } from "@tanstack/react-query";
import {
	getMarqueeAds,
	getMarqueeBanner,
	getMarqueeCollection,
	getMarqueeCredits,
	getMarqueeCurated,
	getMarqueeHub,
	getMarqueePerson,
	getMarqueeRail,
	getMarqueeSeason,
	getMarqueeTitle,
} from "@/functions/marquee/catalog";
import type { Locale } from "@/paraglide/runtime";
import { marqueeKeys } from "./keys";
import type { MarqueePage, MarqueeType } from "./search";

/**
 * Catalogue reads. Route loaders import this module with `await import()` (0194), so
 * the server-function stubs stay out of every page's JavaScript.
 */

/** TMDB's lists change hourly at most (the server caches them for an hour), so a tab never needs them fresher. */
const CATALOG_STALE = 10 * 60_000;

export const marqueePageQueryOptions = (locale: Locale, page: MarqueePage) =>
	queryOptions({
		queryKey: marqueeKeys.page(locale, page),
		queryFn: () => getMarqueeHub({ data: { page, locale } }),
		staleTime: CATALOG_STALE,
	});

export const marqueeRailQueryOptions = (locale: Locale, page: MarqueePage, rail: string) =>
	queryOptions({
		queryKey: marqueeKeys.rail(locale, page, rail),
		queryFn: () => getMarqueeRail({ data: { page, rail, locale } }),
		staleTime: CATALOG_STALE,
	});

export const marqueeTitleQueryOptions = (locale: Locale, type: MarqueeType, id: number) =>
	queryOptions({
		queryKey: marqueeKeys.title(locale, type, id),
		queryFn: () => getMarqueeTitle({ data: { type, id, locale } }),
		staleTime: CATALOG_STALE,
	});

export const marqueeSeasonQueryOptions = (
	locale: Locale,
	id: number,
	season: number | undefined,
	page: number | undefined,
) =>
	queryOptions({
		queryKey: marqueeKeys.season(locale, id, season, page),
		queryFn: () =>
			getMarqueeSeason({
				data: { id, locale, ...(season === undefined ? {} : { season }), ...(page === undefined ? {} : { page }) },
			}),
		staleTime: CATALOG_STALE,
	});

export const marqueeCreditsQueryOptions = (locale: Locale, type: MarqueeType, id: number) =>
	queryOptions({
		queryKey: marqueeKeys.credits(locale, type, id),
		queryFn: () => getMarqueeCredits({ data: { type, id, locale } }),
		staleTime: CATALOG_STALE,
	});

export const marqueePersonQueryOptions = (locale: Locale, id: number) =>
	queryOptions({
		queryKey: marqueeKeys.person(locale, id),
		queryFn: () => getMarqueePerson({ data: { id, locale } }),
		staleTime: CATALOG_STALE,
	});

export const marqueeCollectionQueryOptions = (locale: Locale, id: number) =>
	queryOptions({
		queryKey: marqueeKeys.collection(locale, id),
		queryFn: () => getMarqueeCollection({ data: { id, locale } }),
		staleTime: CATALOG_STALE,
	});

export const marqueeCuratedQueryOptions = (locale: Locale, slug: string) =>
	queryOptions({
		queryKey: marqueeKeys.curated(locale, slug),
		queryFn: () => getMarqueeCurated({ data: { slug, locale } }),
		staleTime: CATALOG_STALE,
	});

/** The admin's banner (decision 0237): the same in every language, so one entry; a change shows within minutes. */
export const marqueeBannerQueryOptions = () =>
	queryOptions({ queryKey: marqueeKeys.banner(), queryFn: () => getMarqueeBanner(), staleTime: 5 * 60_000 });

/** The admin's ads switch (decision 0347): true lets ads run where the env configures them. */
export const marqueeAdsQueryOptions = () =>
	queryOptions({ queryKey: marqueeKeys.ads(), queryFn: () => getMarqueeAds(), staleTime: 5 * 60_000 });
