import { breadcrumbList } from "@/lib/breadcrumbs";
import { type JsonLd, localizedUrl, type SeoImage } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { tmdbImage } from "../../kit/lib/image";
import { MARQUEE_NAME } from "../../lib/brand";
import { GENRE_LABELS } from "../../lib/genres";
import { MARQUEE_PATHS } from "../../links";
import type { TitleFacts } from "../types";

/** The largest backdrop TMDB keeps ready, as the social preview ("og = backdrop"), described as a still of `title`. */
export const preview = (imageBase: string, path: string | null, title: string): SeoImage | null =>
	path
		? {
				url: `${imageBase.replace(/\/$/, "")}/w1280${path}`,
				width: 1280,
				height: 720,
				alt: m.marquee_og_still_alt({ title }),
			}
		: null;

/**
 * A title's trail as a BreadcrumbList: Marquee › Movies (or Series) › the title, as its
 * hub lists it (decision 0496).
 */
export const titleTrailJsonLd = (title: Pick<TitleFacts, "media" | "id" | "slug" | "title">): JsonLd => {
	const hub = title.media === "movie" ? "movies" : "series";
	return breadcrumbList([
		{ label: MARQUEE_NAME, path: MARQUEE_PATHS.home },
		{ label: hub === "movies" ? m.marquee_hub_movies() : m.marquee_hub_series(), path: MARQUEE_PATHS.hub(hub) },
		{ label: title.title, path: MARQUEE_PATHS.title(title.media, title.id, title.slug) },
	]);
};

/** ISO 8601 for a runtime in minutes: 152 → "PT2H32M". */
const duration = (minutes: number) =>
	`PT${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}H` : ""}${minutes % 60}M`;

/** TMDB's own codes that are not BCP 47: "cn" is Cantonese, "xx" no spoken language. */
const TMDB_LANGUAGES: Readonly<Record<string, string | null>> = { cn: "yue", xx: null };

/**
 * A title's original language as the BCP 47 tag `inLanguage` takes, from TMDB's
 * `original_language` (ISO 639-1, with TMDB's own "cn" and "xx"); null when there is none
 * or it isn't a language code (decision 0495).
 */
export function languageTag(code: string | null): string | null {
	if (!code) return null;
	const lower = code.trim().toLowerCase();
	const tag = lower in TMDB_LANGUAGES ? TMDB_LANGUAGES[lower] : lower;
	return tag && /^[a-z]{2,3}$/.test(tag) ? tag : null;
}

type Credited = { id: number; name: string };

/**
 * A title's page as a Movie or TVSeries (decision 0495). No `aggregateRating`: TMDB's vote is
 * a rating from another site, which Google's review-snippet policy forbids marking up.
 * `inLanguage` is the film's original language, not the page's: the page's language is in its
 * `<html lang>` and hreflang.
 */
export function titleJsonLd(
	title: TitleFacts,
	imageBase: string,
	people: { cast: Credited[]; crew: Array<Credited & { jobs: string[] }> },
): JsonLd {
	const url = (path: string) => localizedUrl(path, getLocale());
	const person = (each: Credited) => ({
		"@type": "Person" as const,
		name: each.name,
		url: url(MARQUEE_PATHS.person(each.id)),
	});
	const images = [
		preview(imageBase, title.backdrop, "")?.url,
		tmdbImage(imageBase, title.poster, "poster")?.src,
	].filter((each): each is string => Boolean(each));
	const language = languageTag(title.originalLanguageCode);
	const shared = {
		name: title.title,
		url: url(MARQUEE_PATHS.title(title.media, title.id, title.slug)),
		...(images.length ? { image: images } : {}),
		...(title.overview ? { description: title.overview } : {}),
		...(title.genres.length
			? { genre: title.genres.flatMap((genre) => (GENRE_LABELS[genre] ? [GENRE_LABELS[genre]()] : [])) }
			: {}),
		...(people.cast.length ? { actor: people.cast.slice(0, 10).map(person) } : {}),
		...(title.links.imdb ? { sameAs: [title.links.imdb] } : {}),
		...(language ? { inLanguage: language } : {}),
	};
	if (title.media === "movie") {
		const directors = people.crew.filter((each) => each.jobs.includes("Director"));
		return {
			"@type": "Movie",
			...shared,
			...(title.releaseDate ? { datePublished: title.releaseDate } : {}),
			...(title.runtime ? { duration: duration(title.runtime) } : {}),
			...(directors.length ? { director: directors.map(person) } : {}),
		};
	}
	const creators = people.crew.filter((each) => each.jobs.includes("Creator"));
	return {
		"@type": "TVSeries",
		...shared,
		...(title.releaseDate ? { startDate: title.releaseDate } : {}),
		...(title.status === "Ended" && title.lastAirDate ? { endDate: title.lastAirDate } : {}),
		...(title.seasons ? { numberOfSeasons: title.seasons } : {}),
		...(title.episodes ? { numberOfEpisodes: title.episodes } : {}),
		...(creators.length ? { creator: creators.map(person) } : {}),
	};
}
