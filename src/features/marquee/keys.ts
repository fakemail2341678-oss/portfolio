import { ADS_SWITCH_KEY } from "@/lib/ads/monetag";
import type { Locale } from "@/paraglide/runtime";
import type { DiscoverSearch, LibraryQuery, MarqueePage, MarqueeType, SearchTab } from "./search";

/** Marquee's query keys: the catalogue's answers depend on the language (TMDB's text, the Nepali fill-in). */
export const marqueeKeys = {
	all: ["marquee"] as const,
	catalog: (locale: Locale) => [...marqueeKeys.all, "catalog", locale] as const,
	banner: () => [...marqueeKeys.all, "banner"] as const,
	/** The admin's ads switch, under the key the consent banner reads (decision 0347). */
	ads: () => ADS_SWITCH_KEY,
	page: (locale: Locale, page: MarqueePage) => [...marqueeKeys.catalog(locale), "page", page] as const,
	rail: (locale: Locale, page: MarqueePage, rail: string) => [...marqueeKeys.page(locale, page), "rail", rail] as const,
	title: (locale: Locale, type: MarqueeType, id: number) =>
		[...marqueeKeys.catalog(locale), "title", type, id] as const,
	season: (locale: Locale, id: number, season: number | undefined, page: number | undefined) =>
		[...marqueeKeys.title(locale, "series", id), "season", season ?? "first", page ?? 1] as const,
	credits: (locale: Locale, type: MarqueeType, id: number) =>
		[...marqueeKeys.title(locale, type, id), "credits"] as const,
	person: (locale: Locale, id: number) => [...marqueeKeys.catalog(locale), "person", id] as const,
	collection: (locale: Locale, id: number) => [...marqueeKeys.catalog(locale), "collection", id] as const,
	curated: (locale: Locale, slug: string) => [...marqueeKeys.catalog(locale), "curated", slug] as const,
	search: (locale: Locale, q: string, tab: SearchTab, page: number) =>
		[...marqueeKeys.catalog(locale), "search", q, tab, page] as const,
	suggest: (locale: Locale, q: string) => [...marqueeKeys.catalog(locale), "suggest", q] as const,
	discover: (locale: Locale, filters: DiscoverSearch) => [...marqueeKeys.catalog(locale), "discover", filters] as const,
	/** Anime airing this week (Task 68): the day is the viewer's, so it's read again after a minute. */
	animeWeek: (locale: Locale) => [...marqueeKeys.catalog(locale), "anime-week"] as const,
};

/**
 * The viewer's own reads (decision 0236): not per language for progress, but the rail's
 * titles are; all under `library`, so a save invalidates them together.
 */
export const marqueeLibraryKeys = {
	all: [...marqueeKeys.all, "library"] as const,
	viewer: () => [...marqueeLibraryKeys.all, "viewer"] as const,
	continue: (locale: Locale) => [...marqueeLibraryKeys.all, "continue", locale] as const,
	title: (locale: Locale, media: "movie" | "tv", id: number) =>
		[...marqueeLibraryKeys.all, "title", locale, media, id] as const,
	watch: (locale: Locale, type: MarqueeType, id: number, season?: number, episode?: number) =>
		[...marqueeLibraryKeys.all, "watch", locale, type, id, season ?? null, episode ?? null] as const,
	/** A watch party's page: this viewer's resume and cap are in it. */
	party: (locale: Locale, code: string) => [...marqueeLibraryKeys.all, "party", locale, code] as const,
	/** What the profile saved: every page's My List, ♥ and Like buttons (decision 0240). */
	saved: () => [...marqueeLibraryKeys.all, "saved"] as const,
	shelf: (locale: Locale, tab: "list" | "favourites", query: LibraryQuery) =>
		[...marqueeLibraryKeys.all, "shelf", locale, tab, query] as const,
	history: (locale: Locale, page: number) => [...marqueeLibraryKeys.all, "history", locale, page] as const,
	forYou: (locale: Locale) => [...marqueeLibraryKeys.all, "for-you", locale] as const,
	profiles: (locale: Locale) => [...marqueeLibraryKeys.all, "profiles", locale] as const,
	/** The bell (decision 0241): the profile's alerts and how many are unread. */
	inbox: (locale: Locale) => [...marqueeLibraryKeys.all, "inbox", locale] as const,
	/** The followed series' half of the schedule. */
	following: (locale: Locale) => [...marqueeLibraryKeys.all, "following", locale] as const,
};
