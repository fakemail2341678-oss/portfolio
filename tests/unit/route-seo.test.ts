import { type AnyRoute, createRouter } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { pageTitle } from "@/lib/seo";
import { type Locale, locales, overwriteGetLocale } from "@/paraglide/runtime";
import type { RouterContext } from "@/router";
import { routeTree } from "@/routeTree.gen";

/**
 * SEO rules for EVERY route, from the real route tree: each page's head is
 * computed the way TanStack Router merges it (the deepest route wins per meta
 * name/property and for the title; links and JSON-LD add up), in both locales.
 *
 * - Indexable pages (INDEXABLE below) have a unique localized title and
 *   description, robots index, a canonical, hreflang en/ne/x-default, Open
 *   Graph + Twitter tags and, where they apply, valid JSON-LD.
 * - Every other page is noindex. A new page that is neither fails here: give it
 *   seo() (and add it to INDEXABLE) or privateHead() / a private layout.
 */

type Meta = Record<string, unknown>;
type Link = { rel?: string; hrefLang?: string; href?: string };
type Head = { meta?: Array<Meta | undefined>; links?: Array<Link | undefined> };
type HeadContext = { match: { search: Record<string, unknown> }; params: Record<string, string>; loaderData: unknown };

const SITE = "http://localhost:3000";

// portfolio:start
/** Loader data the portfolio pages' heads read (src/routes/_site). */
const samplePerson = {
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
const sampleAuthor = { author: { name: samplePerson.name } };
const sampleHome = { person: samplePerson, seo: { title: "", description: "", image: null } };
const sampleProject = {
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
const samplePost = {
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
	image: { url: "https://image.tmdb.org/t/p/w1280/backdrop.jpg", width: 1280, height: 720, alt: title },
	jsonLd,
	preload: null,
});
const marqueeContentPages: ReadonlyArray<{
	to: string;
	label: string;
	context: Partial<HeadContext>;
	path: string;
	siteName: string;
}> = [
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
	},
];
// marquee:end

/**
 * Every indexable page: its path (as in FileRoutesByTo, so the home is "/" whichever
 * layout serves it), the context its head() gets, and its expected canonical path.
 */
const INDEXABLE: ReadonlyArray<{
	to: string;
	label: string;
	context: Partial<HeadContext>;
	path: string;
	/** A product of its own titles its pages with its name (Taskline, decision 0208). */
	siteName?: string;
}> = [
	// portfolio:start
	{ to: "/", label: "home", context: { loaderData: sampleHome }, path: "/" },
	{ to: "/work", label: "work", context: { match: { search: {} }, loaderData: sampleAuthor }, path: "/work" },
	{
		to: "/work/$slug",
		label: "case study",
		context: { params: { slug: "ledgerline" }, loaderData: sampleProject },
		path: "/work/ledgerline",
	},
	{ to: "/about", label: "about", context: { loaderData: samplePerson }, path: "/about" },
	{ to: "/journal", label: "journal", context: { loaderData: sampleAuthor }, path: "/journal" },
	{
		to: "/journal/$slug",
		label: "article",
		context: { params: { slug: samplePost.slug }, loaderData: samplePost },
		path: "/journal/server-render-everything",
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

/** Pages titled by their content (loader data), not by a message: the samples aren't translated. */
const CONTENT_TITLED = new Set([
	"home",
	"case study",
	"article",
	// marquee:start
	"marquee title",
	"marquee credits",
	"marquee person",
	"marquee collection",
	"marquee curated",
	// marquee:end
	// @new-feature:content-titled
]);

// Building a router resolves every route's full id ("/_site/work/$slug") and path.
// Nothing loads, so the context is never read.
const router = createRouter({ routeTree, context: {} as RouterContext });
const children = (route: AnyRoute): AnyRoute[] => Object.values(route.children ?? {}) as AnyRoute[];
/** Pages: leaf routes that render something (server-only routes like /sitemap.xml have no component). */
const pages = (Object.values(router.routesById) as AnyRoute[]).filter(
	(route) => children(route).length === 0 && !(route.options.server && !route.options.component),
);
const byTo = new Map(pages.map((route) => [route.to as string, route]));

const ancestry = (route: AnyRoute): AnyRoute[] =>
	route.parentRoute ? [...ancestry(route.parentRoute), route] : [route];

function headFor(route: AnyRoute, context: Partial<HeadContext> = {}) {
	const full: HeadContext = { match: { search: {} }, params: {}, loaderData: undefined, ...context };
	const heads = ancestry(route).map(
		(each) => ((each.options as { head?: (ctx: HeadContext) => Head }).head?.(full) ?? {}) as Head,
	);
	// Router merge rules (headContentUtils): walk from the deepest match up.
	let title: string | undefined;
	const meta = new Map<string, string>();
	const jsonLd: Meta[] = [];
	for (const head of [...heads].reverse()) {
		for (const entry of [...(head.meta ?? [])].reverse()) {
			if (!entry) continue;
			if (typeof entry.title === "string") title ??= entry.title;
			else if ("script:ld+json" in entry) jsonLd.unshift(entry["script:ld+json"] as Meta);
			else {
				const key = (entry.name ?? entry.property) as string | undefined;
				if (key && !meta.has(key)) meta.set(key, String(entry.content));
			}
		}
	}
	const links = heads.flatMap((head) => (head.links ?? []).filter((link): link is Link => Boolean(link)));
	return { title, meta, links, jsonLd };
}

const localized = (path: string, locale: Locale) => new URL(locale === "en" ? path : `/ne${path}`, SITE).href;

afterEach(() => {
	overwriteGetLocale(() => "en");
});

describe.each(locales)("route SEO (%s)", (locale) => {
	const withLocale = <T>(run: () => T): T => {
		overwriteGetLocale(() => locale);
		return run();
	};

	it("every indexable page has a title, description, canonical, hreflang, Open Graph and Twitter tags", () => {
		withLocale(() => {
			for (const page of INDEXABLE) {
				const route = byTo.get(page.to);
				expect(route, page.to).toBeDefined();
				if (!route) continue;
				const head = headFor(route, page.context);
				const where = `${page.label} (${locale})`;
				expect(head.title, where).toMatch(new RegExp(`${page.siteName ?? pageTitle()}$`));
				expect(head.meta.get("description")?.length ?? 0, where).toBeGreaterThan(20);
				expect(head.meta.get("robots"), where).toMatch(/^index, follow/);

				const canonical = head.links.filter((link) => link.rel === "canonical");
				expect(
					canonical.map((link) => link.href),
					where,
				).toEqual([localized(page.path, locale)]);
				const alternates = Object.fromEntries(
					head.links.filter((link) => link.rel === "alternate").map((link) => [link.hrefLang, link.href]),
				);
				expect(alternates, where).toEqual({
					en: localized(page.path, "en"),
					ne: localized(page.path, "ne"),
					"x-default": localized(page.path, "en"),
				});

				expect(head.meta.get("og:url"), where).toBe(localized(page.path, locale));
				for (const key of ["og:title", "og:description", "og:image", "og:image:alt", "twitter:card", "twitter:image"]) {
					expect(head.meta.get(key), `${where} ${key}`).toBeTruthy();
				}
				expect(head.meta.get("og:image"), where).toMatch(/^https?:\/\//);
				expect(head.meta.get("og:locale"), where).toBe(locale === "en" ? "en_US" : "ne_NP");
				// Marquee's own pages carry its card in the page's language (decision 0349).
				if (/^marquee (home|movies|series|anime|about|discover)$/.test(page.label)) {
					expect(head.meta.get("og:image"), where).toMatch(new RegExp(`/marquee/og/${locale}\\.png$`));
				}
			}
		});
	});

	it("indexable pages have unique titles and descriptions", () => {
		withLocale(() => {
			const heads = INDEXABLE.flatMap((page) => {
				const route = byTo.get(page.to);
				return route ? [headFor(route, page.context)] : [];
			});
			const titles = heads.map((head) => head.title);
			const descriptions = heads.map((head) => head.meta.get("description"));
			expect(new Set(titles).size).toBe(INDEXABLE.length);
			expect(new Set(descriptions).size).toBe(INDEXABLE.length);
		});
	});

	it("every other page is noindex", () => {
		withLocale(() => {
			const indexable = new Set(INDEXABLE.map((page) => page.to));
			const others = pages.filter((route) => !indexable.has(route.to));
			expect(others.length).toBeGreaterThan(15);
			for (const route of others) {
				// Detail-style heads may need params; private ones never read them.
				const head = headFor(route, { params: { id: "x", slug: "x" } });
				expect(head.meta.get("robots"), `${route.id} needs privateHead() or seo()`).toMatch(/noindex/);
				expect(head.title, route.id).toBeTruthy();
			}
		});
	});

	it("home describes the site (WebSite)", () => {
		withLocale(() => {
			const route = byTo.get("/");
			if (!route) throw new Error("home");
			const home = INDEXABLE.find((page) => page.to === "/");
			const website = headFor(route, home?.context).jsonLd.find((data) => data["@type"] === "WebSite");
			expect(website).toMatchObject({
				"@context": "https://schema.org",
				"@id": `${localized("/", locale)}#website`,
				name: "Portfolio",
				url: localized("/", locale),
				inLanguage: locale,
			});
		});
	});

	// portfolio:start
	it("the portfolio describes its owner, case studies and articles (Person, CreativeWork, BlogPosting)", () => {
		withLocale(() => {
			const jsonLdOf = (to: string, context: Partial<HeadContext>) => {
				const route = byTo.get(to);
				if (!route) throw new Error(to);
				return headFor(route, context).jsonLd;
			};
			const person = { "@id": `${SITE}/#person` };
			// Every author and creator names the owner beside the @id (a reader of one page needs no other).
			const author = { "@type": "Person", ...person, name: samplePerson.name, url: localized("/", locale) };
			expect(jsonLdOf("/", { loaderData: sampleHome })).toEqual([
				expect.objectContaining({ "@type": "WebSite", publisher: person }),
				expect.objectContaining({
					"@type": "Person",
					...person,
					name: "Aarav Shrestha",
					alternateName: ["आरव श्रेष्ठ"],
					sameAs: ["https://github.com/aarav-shrestha"],
					homeLocation: { "@type": "Place", name: "Patan, Lalitpur" },
					address: { "@type": "PostalAddress", addressLocality: "Lalitpur", addressCountry: "NP" },
					knowsLanguage: ["en", "ne"],
					knowsAbout: samplePerson.knowsAbout,
				}),
			]);
			expect(jsonLdOf("/work", { loaderData: sampleAuthor })).toEqual([
				expect.objectContaining({ "@type": "CollectionPage", author }),
			]);
			expect(jsonLdOf("/journal", { loaderData: sampleAuthor })).toEqual([
				expect.objectContaining({ "@type": "Blog", author }),
			]);
			expect(jsonLdOf("/about", { loaderData: samplePerson })).toEqual([
				expect.objectContaining({ "@type": "ProfilePage", mainEntity: expect.objectContaining(person) }),
			]);
			const caseUrl = localized("/work/ledgerline", locale);
			expect(jsonLdOf("/work/$slug", { params: { slug: "ledgerline" }, loaderData: sampleProject })).toEqual([
				expect.objectContaining({
					"@type": "CreativeWork",
					"@id": `${caseUrl}#work`,
					name: "Ledgerline",
					// No uploaded cover and no card of its own: the work index's card (decision 0343).
					image: `${SITE}/portfolio/og/work/${locale}.png`,
					creator: author,
					inLanguage: locale,
				}),
			]);
			const articleUrl = localized("/journal/server-render-everything", locale);
			expect(jsonLdOf("/journal/$slug", { params: { slug: samplePost.slug }, loaderData: samplePost })).toEqual([
				expect.objectContaining({
					"@type": "BlogPosting",
					"@id": `${articleUrl}#article`,
					headline: samplePost.title,
					datePublished: "2026-09-02",
					dateModified: "2026-10-14",
					// No uploaded cover: the journal's card, as og:image.
					image: `${SITE}/portfolio/og/journal/${locale}.png`,
					author,
				}),
			]);
			const article = headFor(byTo.get("/journal/$slug") as AnyRoute, { loaderData: samplePost });
			expect(article.meta.get("article:modified_time")).toBe("2026-10-14");
			expect(article.meta.get("og:image")).toBe(`${SITE}/portfolio/og/journal/${locale}.png`);
		});
	});

	it("no JSON-LD names a placeholder: every URL in it is the site's or a public https address", () => {
		withLocale(() => {
			for (const page of INDEXABLE) {
				const route = byTo.get(page.to);
				if (!route) continue;
				const urls = JSON.stringify(headFor(route, page.context).jsonLd).match(/[a-z]+:\/\/[^"\s]+/gi) ?? [];
				for (const url of urls) {
					const { protocol, hostname } = new URL(url);
					expect(`${protocol}//${hostname}`, `${page.label} (${locale}): ${url}`).toMatch(
						/^(https:\/\/(?!([^/]*\.)?example\.(com|net|org)$)[^/]+|http:\/\/localhost)$/,
					);
				}
			}
		});
	});

	it("a filtered work index is noindex, still canonical to the full list", () => {
		withLocale(() => {
			const route = byTo.get("/work");
			if (!route) throw new Error("work");
			const head = headFor(route, { match: { search: { discipline: "ai" } } });
			expect(head.meta.get("robots")).toBe("noindex, follow");
			expect(head.links.find((link) => link.rel === "canonical")?.href).toBe(localized("/work", locale));
		});
	});
	// portfolio:end
});

it("English and Nepali pages have different titles (except pages titled by their content)", () => {
	const titles = (locale: Locale) => {
		overwriteGetLocale(() => locale);
		return INDEXABLE.filter((page) => !CONTENT_TITLED.has(page.label)).map((page) => {
			const route = byTo.get(page.to);
			return route ? headFor(route, page.context).title : undefined;
		});
	};
	const en = titles("en");
	const ne = titles("ne");
	en.forEach((title, index) => {
		expect(title).not.toBe(ne[index]);
	});
});
