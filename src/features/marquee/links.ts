import { linkOptions } from "@tanstack/react-router";
import { titleParam } from "./lib/slug";
import {
	type DiscoverSearch,
	type LibraryQuery,
	type LibraryTab,
	MARQUEE_HUBS,
	type MarqueeHub,
	type MarqueePage,
	type SearchTab,
	typeOfMedia,
} from "./search";

/**
 * Every link into Marquee (PLAN 12.5, "Paths"): pages link through these, so moving the
 * product is a move of `src/routes/_marquee/app/marquee` and this file. Links arrive with
 * their routes (PLAN 12.3).
 */

type Media = "movie" | "tv";

export const marqueeLinks = {
	home: () => linkOptions({ to: "/app/marquee" }),
	hub: (hub: MarqueeHub) => linkOptions({ to: "/app/marquee/$hub", params: { hub } }),
	/** A title's page, by TMDB's media type and id, with its slug (decision 0235). */
	title: (media: Media, id: number, slug: string) =>
		linkOptions({ to: "/app/marquee/$type/$id", params: { type: typeOfMedia(media), id: titleParam(id, slug) } }),
	credits: (media: Media, id: number, slug: string) =>
		linkOptions({
			to: "/app/marquee/$type/$id/credits",
			params: { type: typeOfMedia(media), id: titleParam(id, slug) },
		}),
	/** The watch page (noindex): a movie, or a series' episode (none: where the viewer is, else the first). */
	watch: (media: Media, id: number, slug: string, episode?: { season: number; episode: number } | null) =>
		linkOptions({
			to: "/app/marquee/watch/$type/$id",
			params: { type: typeOfMedia(media), id: titleParam(id, slug) },
			search: episode ? { s: episode.season, e: episode.episode } : {},
		}),
	/** A watch party (noindex, decision 0243): the link its host shares. */
	party: (code: string) => linkOptions({ to: "/app/marquee/party/$code", params: { code } }),
	person: (id: number) => linkOptions({ to: "/app/marquee/person/$id", params: { id: String(id) } }),
	collection: (id: number) => linkOptions({ to: "/app/marquee/collection/$id", params: { id: String(id) } }),
	/** A collection the admin put together (decision 0242). */
	curated: (slug: string) => linkOptions({ to: "/app/marquee/c/$slug", params: { slug } }),
	/** A random title from the page's good lists: a redirect, so it works without JavaScript. */
	surprise: (from: MarqueePage) => linkOptions({ to: "/app/marquee/surprise", search: { from } }),
	/** The search page (noindex): a query, a tab and a page; without a query, the page asks for one. */
	search: (q?: string, tab?: SearchTab) => linkOptions({ to: "/app/marquee/search", search: { q, tab } }),
	/** Discover (indexable), with any of its filters (decision 0239). */
	discover: (filters: Partial<DiscoverSearch> = {}) => linkOptions({ to: "/app/marquee/discover", search: filters }),
	/** The library (noindex, decision 0240): My List, ♥, Continue watching, History. */
	library: (tab: LibraryTab = "list", query: Partial<LibraryQuery> = {}) =>
		linkOptions({ to: "/app/marquee/library/$tab", params: { tab }, search: query }),
	/** Who's watching: the picker, and managing profiles (noindex). */
	profiles: () => linkOptions({ to: "/app/marquee/profiles" }),
	/** The schedule (noindex, decision 0241): followed series for 14 days, anime this week. */
	schedule: () => linkOptions({ to: "/app/marquee/schedule" }),
	/** The account (noindex, decision 0249): the shared account sections in Marquee's look. */
	account: () => linkOptions({ to: "/app/marquee/account" }),
	about: (hash?: string) => linkOptions({ to: "/app/marquee/about", ...(hash ? { hash } : {}) }),
	signIn: (redirect?: string) => linkOptions({ to: "/app/marquee/sign-in", search: { redirect } }),
	signUp: (redirect?: string) => linkOptions({ to: "/app/marquee/sign-up", search: { redirect } }),
};

/** De-localized paths for redirects, `?redirect=` targets, heads and the sitemap. */
export const MARQUEE_PATHS = {
	home: "/app/marquee",
	about: "/app/marquee/about",
	discover: "/app/marquee/discover",
	search: "/app/marquee/search",
	library: (tab: LibraryTab = "list") => `/app/marquee/library/${tab}`,
	profiles: "/app/marquee/profiles",
	schedule: "/app/marquee/schedule",
	account: "/app/marquee/account",
	hub: (hub: MarqueeHub) => `/app/marquee/${hub}`,
	title: (media: Media, id: number, slug: string) => `/app/marquee/${typeOfMedia(media)}/${titleParam(id, slug)}`,
	credits: (media: Media, id: number, slug: string) => `${MARQUEE_PATHS.title(media, id, slug)}/credits`,
	person: (id: number) => `/app/marquee/person/${id}`,
	collection: (id: number) => `/app/marquee/collection/${id}`,
	curated: (slug: string) => `/app/marquee/c/${slug}`,
} as const;

/** Marquee's indexable pages without parameters (PLAN 12.5, "SEO"); titles come from `pd_title` (sitemap.ts). */
export const MARQUEE_SITEMAP: ReadonlyArray<string> = [
	MARQUEE_PATHS.home,
	...MARQUEE_HUBS.map(MARQUEE_PATHS.hub),
	MARQUEE_PATHS.discover,
	MARQUEE_PATHS.about,
];
