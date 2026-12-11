/**
 * The indexable pages, one entry per route, shared by the route SEO test
 * (tests/unit/route-seo.test.ts: each has the head of an indexable page) and the
 * sitemap test (tests/server/sitemap.test.ts: the sitemap lists exactly these).
 */

/** One meta tag or JSON-LD object of a head. */
export type Meta = Record<string, unknown>;
/** What a route's head() gets: the search, the params and the loader's data. */
export type HeadContext = {
	match: { search: Record<string, unknown> };
	params: Record<string, string>;
	loaderData: unknown;
};

/**
 * One indexable page: its route (as in FileRoutesByTo, so the home is "/" whichever
 * layout serves it), the context its head() gets, and its expected canonical path.
 */
export type IndexablePage = {
	to: string;
	label: string;
	context: Partial<HeadContext>;
	path: string;
	/** A product of its own titles its pages with its name (Taskline, decision 0208). */
	siteName?: string;
	/**
	 * How the sitemap lists it: by default at `path`; "rows" once per published row (the
	 * feature's own tests check which); `unlisted` not at all, for the reason given.
	 */
	sitemap?: "rows" | { unlisted: string };
};
// portfolio:start
/** The person the about page, the home and every author name (src/routes/_site). */
export const samplePerson = {
	name: "Aarav Shrestha",
	alternateNames: ["आरव श्रेष्ठ"],
	role: "Full-stack developer",
	description: "Ten years of shipping web products end to end, from schema to pixel.",
	// A real profile, a reserved example host and a plain-http address: only the first is a sameAs.
	socials: ["https://github.com/aarav-shrestha", "https://example.com/linkedin", "http://dev.to/aarav"],
	location: "Patan, Lalitpur",
	timezone: "Asia/Kathmandu",
	knowsAbout: ["TypeScript", "PostgreSQL"],
	image: null,
};
/** The author a list or detail head names. */
export const sampleAuthor = { author: { name: samplePerson.name } };
/** The home page's loader data. */
export const sampleHome = { person: samplePerson, seo: { title: "", description: "", image: null } };
/** A case study's loader data. */
export const sampleProject = {
	title: "Ledgerline",
	summary: "A treasury dashboard that closes the month in hours, not days.",
	slug: "ledgerline",
	year: 2026,
	client: "Himal Capital",
	stack: ["PostgreSQL", "TanStack Start"],
	image: null,
	preview: false,
	...sampleAuthor,
};
/** An article's loader data. */
export const samplePost = {
	title: "Server-render everything",
	excerpt: "A love letter to complete HTML, and why spinners are expensive.",
	slug: "server-render-everything",
	publishedAt: "2026-09-02",
	updatedAt: "2026-10-14",
	tags: ["React", "SSR"],
	image: null,
	preview: false,
	...sampleAuthor,
};
// portfolio:end

// marquee:start
/** The heads of Marquee's pages titled by TMDB (src/features/marquee/title/load.ts builds them). */
const marqueeHead = (title: string, path: string, jsonLd: Meta) => ({
	title,
	description: `${title}: a sample description long enough for the rules.`,
	path,
	// Its alt describes the picture, as preview() writes it (marquee_og_still_alt).
	image: {
		url: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
		width: 1280,
		height: 720,
		alt: `A still from ${title}`,
	},
	jsonLd,
	preload: null,
});
/** Marquee's title, credits, person and collection pages are listed or left out by kind. */
const NOT_LISTED = "linked from its title page, not listed: the sitemap lists the titles (decision 0491)";
const marqueeContentPages: ReadonlyArray<IndexablePage> = [
	{
		to: "/app/marquee/$type/$id",
		label: "marquee title",
		context: {
			params: { type: "movie", id: "550-fight-club" },
			loaderData: marqueeHead("Fight Club (1999)", "/app/marquee/movie/550-fight-club", {
				"@type": "Movie",
				name: "Fight Club",
			}),
		},
		path: "/app/marquee/movie/550-fight-club",
		siteName: "Marquee",
		sitemap: "rows",
	},
	{
		to: "/app/marquee/$type/$id/credits",
		label: "marquee credits",
		context: {
			params: { type: "series", id: "1396-breaking-bad" },
			loaderData: marqueeHead("Breaking Bad: cast and crew", "/app/marquee/series/1396-breaking-bad/credits", {
				"@type": "WebPage",
				name: "Breaking Bad: cast and crew",
			}),
		},
		path: "/app/marquee/series/1396-breaking-bad/credits",
		siteName: "Marquee",
		sitemap: { unlisted: NOT_LISTED },
	},
	{
		to: "/app/marquee/person/$id",
		label: "marquee person",
		context: {
			params: { id: "287" },
			loaderData: marqueeHead("Brad Pitt", "/app/marquee/person/287", { "@type": "Person", name: "Brad Pitt" }),
		},
		path: "/app/marquee/person/287",
		siteName: "Marquee",
		sitemap: { unlisted: NOT_LISTED },
	},
	{
		to: "/app/marquee/collection/$id",
		label: "marquee collection",
		context: {
			params: { id: "263" },
			loaderData: marqueeHead("The Dark Knight Collection", "/app/marquee/collection/263", {
				"@type": "CollectionPage",
				name: "The Dark Knight Collection",
			}),
		},
		path: "/app/marquee/collection/263",
		siteName: "Marquee",
		sitemap: { unlisted: NOT_LISTED },
	},
	{
		to: "/app/marquee/c/$slug",
		label: "marquee curated",
		context: {
			params: { slug: "festival-picks" },
			loaderData: marqueeHead("Festival picks", "/app/marquee/c/festival-picks", {
				"@type": "CollectionPage",
				name: "Festival picks",
			}),
		},
		path: "/app/marquee/c/festival-picks",
		siteName: "Marquee",
		sitemap: "rows",
	},
];
// marquee:end

/** Every indexable page (a new public page goes here, and in the sitemap unless it says why not). */
export const INDEXABLE: ReadonlyArray<IndexablePage> = [
	// portfolio:start
	{ to: "/", label: "home", context: { loaderData: sampleHome }, path: "/" },
	{ to: "/work", label: "work", context: { match: { search: {} }, loaderData: sampleAuthor }, path: "/work" },
	{
		to: "/work/$slug",
		label: "case study",
		context: { params: { slug: "ledgerline" }, loaderData: sampleProject },
		path: "/work/ledgerline",
		sitemap: "rows",
	},
	{ to: "/about", label: "about", context: { loaderData: samplePerson }, path: "/about" },
	{ to: "/journal", label: "journal", context: { loaderData: sampleAuthor }, path: "/journal" },
	{
		to: "/journal/$slug",
		label: "article",
		context: { params: { slug: samplePost.slug }, loaderData: samplePost },
		path: "/journal/server-render-everything",
		sitemap: "rows",
	},
	{ to: "/contact", label: "contact", context: {}, path: "/contact" },
	// portfolio:end
	// apps:start
	{ to: "/apps", label: "apps", context: {}, path: "/apps" },
	{ to: "/apps/notes", label: "notes", context: { match: { search: {} } }, path: "/apps/notes" },
	{ to: "/apps/links", label: "links", context: {}, path: "/apps/links" },
	{ to: "/apps/habits", label: "habits", context: { match: { search: {} } }, path: "/apps/habits" },
	{ to: "/apps/forms", label: "forms", context: {}, path: "/apps/forms" },
	// apps:end
	{ to: "/app/taskline", label: "taskline", context: {}, path: "/app/taskline", siteName: "Taskline" }, // @taskline
	// marquee:start
	{ to: "/app/marquee", label: "marquee home", context: {}, path: "/app/marquee", siteName: "Marquee" },
	...(["movies", "series", "anime"] as const).map((hub) => ({
		to: "/app/marquee/$hub",
		label: `marquee ${hub}`,
		context: { params: { hub } },
		path: `/app/marquee/${hub}`,
		siteName: "Marquee",
	})),
	{ to: "/app/marquee/about", label: "marquee about", context: {}, path: "/app/marquee/about", siteName: "Marquee" },
	{
		to: "/app/marquee/discover",
		label: "marquee discover",
		context: {},
		path: "/app/marquee/discover",
		siteName: "Marquee",
	},
	...marqueeContentPages,
	// marquee:end
	// chaal:start
	{ to: "/app/chaal", label: "chaal home", context: {}, path: "/app/chaal", siteName: "Chaal" },
	{ to: "/app/chaal/about", label: "chaal about", context: {}, path: "/app/chaal/about", siteName: "Chaal" },
	{ to: "/app/chaal/analysis", label: "chaal analysis", context: {}, path: "/app/chaal/analysis", siteName: "Chaal" },
	{ to: "/app/chaal/play", label: "chaal play", context: {}, path: "/app/chaal/play", siteName: "Chaal" },
	{ to: "/app/chaal/puzzles", label: "chaal puzzles", context: {}, path: "/app/chaal/puzzles", siteName: "Chaal" },
	{ to: "/app/chaal/players", label: "chaal players", context: {}, path: "/app/chaal/players", siteName: "Chaal" },
	{ to: "/app/chaal/watch", label: "chaal watch", context: {}, path: "/app/chaal/watch", siteName: "Chaal" },
	{
		to: "/app/chaal/broadcasts",
		label: "chaal broadcasts",
		context: {},
		path: "/app/chaal/broadcasts",
		siteName: "Chaal",
	},
	{
		to: "/app/chaal/tournaments",
		label: "chaal tournaments",
		context: {},
		path: "/app/chaal/tournaments",
		siteName: "Chaal",
	},
	// chaal:end
	{ to: "/app/kharcha", label: "kharcha", context: {}, path: "/app/kharcha", siteName: "Kharcha" }, // @kharcha
	// @strip-demo:indexable (the neutral landing page goes here when the portfolio is stripped)
	// @new-feature:indexable
];
