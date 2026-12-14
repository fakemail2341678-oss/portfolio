import "@tanstack/react-start/server-only";
import type { EpisodeRef } from "@/features/marquee/title/types";
import type { TitleDetails, TitleList, TitleSummary } from "./mappers";

/**
 * TMDB's Nepali answers with English filled in where TMDB has none (decision 0244): names,
 * overviews, episode and season names, videos and reviews. Split from `mappers.ts` (0505).
 */

const DEVANAGARI = /\p{Script=Devanagari}/u;

/**
 * A name from TMDB's Nepali answer, or the English one. Without a Nepali translation TMDB
 * answers a title in its original language (モブサイコ100, Socias por accidente), not blank,
 * so a name counts as Nepali only when it's written in Devanagari (decision 0244).
 */
export const nepaliName = (nepali: string, english: string) => {
	const value = nepali.trim();
	return value && (DEVANAGARI.test(value) || !english.trim()) ? value : english;
};

/** Blank Nepali text filled in from English: TMDB has almost none. The slug is always English's. */
export const fillIn = <T extends TitleSummary>(nepali: T, english: T): T => ({
	...nepali,
	slug: english.slug,
	title: nepaliName(nepali.title, english.title),
	overview: nepali.overview.trim() || english.overview,
});

/**
 * A list's Nepali titles filled in. The two languages are read and cached apart, so a title can be
 * new in one alone: without its English it is left out unless its name is Nepali, rather than shown
 * in its original language.
 */
const fillInTitles = (nepali: TitleSummary[], english: TitleSummary[]) => {
	// Keyed by media type too: a mixed list (trending/all) can hold a movie and a series with one id.
	const byKey = new Map(english.map((item) => [`${item.media}:${item.id}`, item]));
	return nepali.flatMap((item) => {
		const fallback = byKey.get(`${item.media}:${item.id}`);
		if (fallback) return [fillIn(item, fallback)];
		return DEVANAGARI.test(item.title) ? [item] : [];
	});
};

export const fillInList = (nepali: TitleList, english: TitleList): TitleList => ({
	...nepali,
	results: fillInTitles(nepali.results, english.results),
});

/** TMDB names what it has no Nepali name for "Episode 3", "एपिसोड ३" or "Season 2", or leaves it blank. */
const PLACEHOLDER_NAME = /^(episode|season|एपिसोड|भाग|सिजन)\s*[\d०-९]+$/i;

/** An episode's or a season's Nepali name, or the English one where TMDB has only a placeholder for it. */
export const ownName = (nepali: string, english: string) => {
	const name = nepali.trim();
	if (!name) return english;
	return PLACEHOLDER_NAME.test(name) && english.trim() && !PLACEHOLDER_NAME.test(english.trim()) ? english : name;
};

const fillInRef = (nepali: EpisodeRef | null, english: EpisodeRef | null) =>
	// The same episode only: the two answers are cached apart, and one can be a week behind the other.
	nepali && english && nepali.season === english.season && nepali.episode === english.episode
		? { ...nepali, name: ownName(nepali.name, english.name) }
		: nepali;

/**
 * A title's Nepali details with English where TMDB has nothing: names, overview, the
 * season names, videos and reviews (TMDB filters both by language, and has almost no
 * Nepali ones). Never the tagline: the subtitle line is simply absent then.
 */
export const fillInDetails = (nepali: TitleDetails, english: TitleDetails): TitleDetails => {
	const seasons = new Map(english.seasonList.map((season) => [season.number, season]));
	return {
		...fillIn(nepali, english),
		next: fillInRef(nepali.next, english.next),
		latest: fillInRef(nepali.latest, english.latest),
		seasonList: nepali.seasonList.map((season) => ({
			...season,
			name: ownName(season.name, seasons.get(season.number)?.name ?? ""),
		})),
		collection:
			nepali.collection && english.collection
				? { ...nepali.collection, name: nepaliName(nepali.collection.name, english.collection.name) }
				: nepali.collection,
		videos: nepali.videos.length ? nepali.videos : english.videos,
		reviews: nepali.reviews.length ? nepali.reviews : english.reviews,
		recommendations: fillInTitles(nepali.recommendations, english.recommendations),
		similar: fillInTitles(nepali.similar, english.similar),
	};
};
