import { afterEach, describe, expect, it } from "vitest";
import { languageTag, preview, titleJsonLd, titleTrailJsonLd } from "@/features/marquee/title/lib/structured-data";
import type { TitleFacts } from "@/features/marquee/title/types";
import { localizedUrl } from "@/lib/seo";
import { overwriteGetLocale } from "@/paraglide/runtime";

const IMAGE_BASE = "https://image.tmdb.org/t/p/";

const facts = (overrides: Partial<TitleFacts> = {}): TitleFacts => ({
	media: "movie",
	id: 129,
	slug: "spirited-away",
	title: "Spirited Away",
	year: 2001,
	poster: "/poster.jpg",
	backdrop: "/backdrop.jpg",
	overview: "A girl wanders into a world of spirits.",
	genres: [16],
	rating: 8.5,
	tagline: "",
	runtime: 125,
	seasons: null,
	certification: "PG",
	originalTitle: "千と千尋の神隠し",
	originalLanguage: "Japanese",
	originalLanguageCode: "ja",
	logo: null,
	votes: 17000,
	status: "Released",
	releaseDate: "2001-07-20",
	lastAirDate: null,
	episodes: null,
	next: null,
	latest: null,
	spokenLanguages: ["Japanese"],
	networks: [],
	companies: [],
	countries: [],
	budget: 0,
	revenue: 0,
	ratings: [],
	alternativeTitles: [],
	keywords: [],
	links: { imdb: null, wikidata: null, facebook: null, instagram: null, twitter: null, homepage: null },
	collection: null,
	...overrides,
});

const PEOPLE = {
	cast: [{ id: 1, name: "Rumi Hiiragi" }],
	crew: [{ id: 2, name: "Hayao Miyazaki", jobs: ["Director"] }],
};

afterEach(() => overwriteGetLocale(() => "en"));

/** A Marquee title's JSON-LD (decision 0495). */
describe("a title's JSON-LD", () => {
	it("has no aggregateRating: TMDB's vote is another site's rating", () => {
		const data = titleJsonLd(facts(), IMAGE_BASE, PEOPLE);
		expect(data).not.toHaveProperty("aggregateRating");
		expect(JSON.stringify(data)).not.toContain("AggregateRating");
	});

	it("gives the film's original language as inLanguage, on the Nepali page too", () => {
		overwriteGetLocale(() => "ne");
		const data = titleJsonLd(facts(), IMAGE_BASE, PEOPLE);
		expect(data).toMatchObject({
			"@type": "Movie",
			inLanguage: "ja",
			url: localizedUrl("/app/marquee/movie/129-spirited-away", "ne"),
			director: [{ "@type": "Person", name: "Hayao Miyazaki" }],
		});
	});

	it("leaves inLanguage out when TMDB has no language for it", () => {
		for (const code of [null, "xx", ""]) {
			const data = titleJsonLd(facts({ originalLanguageCode: code }), IMAGE_BASE, PEOPLE);
			expect(data, String(code)).not.toHaveProperty("inLanguage");
		}
	});

	it("does the same for a series", () => {
		const data = titleJsonLd(
			facts({ media: "tv", id: 1396, slug: "breaking-bad", originalLanguageCode: "en", seasons: 5 }),
			IMAGE_BASE,
			{ cast: [], crew: [] },
		);
		expect(data).toMatchObject({ "@type": "TVSeries", inLanguage: "en", numberOfSeasons: 5 });
		expect(data).not.toHaveProperty("aggregateRating");
	});
});

describe("languageTag", () => {
	it("turns TMDB's codes into BCP 47 tags", () => {
		expect(languageTag("ja")).toBe("ja");
		expect(languageTag("EN")).toBe("en");
		expect(languageTag("cn")).toBe("yue");
		expect(languageTag("xx")).toBeNull();
		expect(languageTag(null)).toBeNull();
		expect(languageTag("not a code")).toBeNull();
	});
});

describe("a title's trail and preview (decision 0496)", () => {
	it("is Marquee › Movies › the title, at the page's locale", () => {
		overwriteGetLocale(() => "ne");
		expect(titleTrailJsonLd(facts())).toEqual({
			"@type": "BreadcrumbList",
			itemListElement: [
				{ "@type": "ListItem", position: 1, name: "Marquee", item: localizedUrl("/app/marquee", "ne") },
				{ "@type": "ListItem", position: 2, name: "चलचित्र", item: localizedUrl("/app/marquee/movies", "ne") },
				{
					"@type": "ListItem",
					position: 3,
					name: "Spirited Away",
					item: localizedUrl("/app/marquee/movie/129-spirited-away", "ne"),
				},
			],
		});
	});

	it("a series sits under Series", () => {
		const trail = titleTrailJsonLd(facts({ media: "tv", id: 1396, slug: "breaking-bad", title: "Breaking Bad" }));
		expect(JSON.stringify(trail)).toContain(localizedUrl("/app/marquee/series", "en"));
		expect(JSON.stringify(trail)).toContain('"name":"Series"');
	});

	it("the backdrop's alt says it is a still, not the bare title", () => {
		expect(preview(IMAGE_BASE, "/b.jpg", "Spirited Away")).toMatchObject({
			url: "https://image.tmdb.org/t/p/w1280/b.jpg",
			alt: "A still from Spirited Away",
		});
		expect(preview(IMAGE_BASE, null, "Spirited Away")).toBeNull();
	});
});
