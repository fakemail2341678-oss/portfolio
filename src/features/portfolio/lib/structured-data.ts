import type { Blog, BlogPosting, CollectionPage, CreativeWork, Person, ProfilePage } from "schema-dts";
import { breadcrumbList } from "@/lib/breadcrumbs";
import type { Localized } from "@/lib/i18n/localized";
import { absoluteUrl } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { getLocale, locales, localizeHref } from "@/paraglide/runtime";

/**
 * schema.org objects for the portfolio pages (emitted through seo({ jsonLd })).
 * The owner is one Person with a stable @id that every page points to.
 */

/** What every person-related object needs; loaders return exactly this. */
export type PersonInput = {
	name: string;
	/** The name as written in the other languages (alternateName). */
	alternateNames: ReadonlyArray<string>;
	role: string;
	description: string;
	/** Public profile addresses only (isProfileLink). */
	socials: ReadonlyArray<string>;
	/** Where the owner works from (the profile's location). */
	location: string;
	/** The profile's IANA time zone, which names the country (COUNTRY_BY_TIME_ZONE). */
	timezone: string;
	/** What the owner builds with (the profile's toolbox). */
	knowsAbout: ReadonlyArray<string>;
	/** The portrait's 1200 × 630 crop, when there is one. */
	image: string | null;
};

/** The owner's stable @id, which every page (and the WebSite) points to. */
export const personId = () => absoluteUrl("/#person");
const pageUrl = (path: string) => absoluteUrl(localizeHref(path));

/** Who wrote a page: the owner's name, which every author and creator carries beside the @id. */
export type AuthorInput = { name: string };

/** What a loader passes for a page's author: the profile's name. */
export const authorInput = (profile: { name: string }): AuthorInput => ({ name: profile.name });

/** The owner as an author or creator: the @id, plus the name and address a reader of one page needs. */
const personRef = (author: AuthorInput) => ({
	"@type": "Person" as const,
	"@id": personId(),
	name: author.name,
	url: pageUrl("/"),
});

/** Hosts reserved for examples and tests (RFC 2606, RFC 6761): never a real profile. */
const RESERVED_HOST = /(^|\.)(example\.(com|net|org)|example|test|invalid|localhost)$/i;
/** A handle still waiting for its value, as the seed writes it ("[to come]"). */
const PLACEHOLDER_HANDLE = /^\s*\[.*\]\s*$/;

/** A social link sameAs may name: an https address, not a reserved example host, not a placeholder handle. */
export const isProfileLink = (social: { href: string; handle?: string }): boolean => {
	if (social.handle !== undefined && PLACEHOLDER_HANDLE.test(social.handle)) return false;
	try {
		const url = new URL(social.href);
		return url.protocol === "https:" && !RESERVED_HOST.test(url.hostname);
	} catch {
		return false;
	}
};

/** The profile's name in its other languages: each one given and unlike the name the page shows. */
export const otherNames = (name: Localized, shown: string): string[] =>
	[...new Set(Object.values(name).map((value) => value.trim()))].filter((value) => value !== "" && value !== shown);

/**
 * A time zone used by one country only, as ISO 3166-1 alpha-2 (the Person's addressCountry).
 * A zone missing here gives no country: it is never guessed (decision 0490).
 */
const COUNTRY_BY_TIME_ZONE: Readonly<Record<string, string>> = { "Asia/Kathmandu": "NP" };

/** The town of a location written "place, town": its last part. */
const localityOf = (location: string) => location.split(",").at(-1)?.trim() ?? "";

const addressOf = (person: PersonInput) => {
	const locality = localityOf(person.location);
	const country = COUNTRY_BY_TIME_ZONE[person.timezone];
	if (!locality && !country) return {};
	return {
		address: {
			"@type": "PostalAddress" as const,
			...(locality ? { addressLocality: locality } : {}),
			...(country ? { addressCountry: country } : {}),
		},
	};
};

/** The portfolio's owner (home page). */
export const personJsonLd = (person: PersonInput): Exclude<Person, string> => {
	// Checked again here, so no caller can put a placeholder in sameAs.
	const sameAs = person.socials.filter((href) => isProfileLink({ href }));
	return {
		"@type": "Person",
		"@id": personId(),
		name: person.name,
		...(person.alternateNames.length > 0 ? { alternateName: [...person.alternateNames] } : {}),
		jobTitle: person.role,
		description: person.description,
		url: pageUrl("/"),
		homeLocation: { "@type": "Place", name: person.location },
		...addressOf(person),
		// The languages the site is written in, which the owner writes it in.
		knowsLanguage: [...locales],
		...(person.knowsAbout.length > 0 ? { knowsAbout: [...person.knowsAbout] } : {}),
		...(person.image ? { image: absoluteUrl(person.image) } : {}),
		...(sameAs.length > 0 ? { sameAs } : {}),
	};
};

/** What a loader passes for the owner: the profile's fields that personJsonLd reads. */
export const personInput = (profile: {
	name: string;
	alternateNames: ReadonlyArray<string>;
	role: string;
	intro: string;
	location: string;
	timezone: string;
	toolbox: ReadonlyArray<string>;
	socials: ReadonlyArray<{ href: string; handle: string }>;
	portrait: { og: string } | null;
}): PersonInput => ({
	name: profile.name,
	alternateNames: profile.alternateNames,
	role: profile.role,
	description: profile.intro,
	socials: profile.socials.filter(isProfileLink).map((social) => social.href),
	location: profile.location,
	timezone: profile.timezone,
	knowsAbout: profile.toolbox,
	image: profile.portrait?.og ?? null,
});

/** The about page: a profile page whose main entity is the owner. */
export const profilePageJsonLd = (person: PersonInput): Exclude<ProfilePage, string> => ({
	"@type": "ProfilePage",
	url: pageUrl("/about"),
	inLanguage: getLocale(),
	mainEntity: personJsonLd(person),
});

/** A list page (work index, journal) in the current language. */
export const collectionPageJsonLd = (input: { name: string; description: string; path: string; author: AuthorInput }) =>
	({
		"@type": "CollectionPage",
		name: input.name,
		description: input.description,
		url: pageUrl(input.path),
		inLanguage: getLocale(),
		author: personRef(input.author),
	}) satisfies Exclude<CollectionPage, string>;

/** The journal as a Blog. */
export const blogJsonLd = (input: {
	name: string;
	description: string;
	author: AuthorInput;
}): Exclude<Blog, string> => ({
	"@type": "Blog",
	name: input.name,
	description: input.description,
	url: pageUrl("/journal"),
	inLanguage: getLocale(),
	author: personRef(input.author),
});

export type CaseStudyJsonLdInput = {
	title: string;
	summary: string;
	slug: string;
	year: number;
	client: string;
	stack: ReadonlyArray<string>;
	/** The page's social image (an uploaded cover or its card), a site path or an absolute URL. */
	image: string;
	author: AuthorInput;
};

/** A case study: the project as a CreativeWork by the owner, made for the client. */
export const caseStudyJsonLd = (project: CaseStudyJsonLdInput): Exclude<CreativeWork, string> => {
	const url = pageUrl(`/work/${project.slug}`);
	return {
		"@type": "CreativeWork",
		"@id": `${url}#work`,
		name: project.title,
		description: project.summary,
		url,
		dateCreated: String(project.year),
		inLanguage: getLocale(),
		keywords: project.stack.join(", "),
		image: absoluteUrl(project.image),
		creator: personRef(project.author),
		sourceOrganization: { "@type": "Organization", name: project.client },
	};
};

export type ArticleJsonLdInput = {
	title: string;
	excerpt: string;
	slug: string;
	publishedAt: string;
	/** YYYY-MM-DD, never before publishedAt. */
	updatedAt: string;
	tags: ReadonlyArray<string>;
	/** The page's social image (an uploaded cover or the journal's card), a site path or an absolute URL. */
	image: string;
	author: AuthorInput;
};

/** A journal article. */
export const articleJsonLd = (post: ArticleJsonLdInput): Exclude<BlogPosting, string> => {
	const url = pageUrl(`/journal/${post.slug}`);
	return {
		"@type": "BlogPosting",
		"@id": `${url}#article`,
		headline: post.title,
		description: post.excerpt,
		url,
		mainEntityOfPage: url,
		datePublished: post.publishedAt,
		dateModified: post.updatedAt,
		inLanguage: getLocale(),
		keywords: post.tags.join(", "),
		image: absoluteUrl(post.image),
		author: personRef(post.author),
	};
};

/**
 * A case study's or article's trail as a BreadcrumbList: Home › Work (or Journal) › its title,
 * as a reader reaches it. The routes' own crumbs can't give it: the list page is a sibling
 * route, not a parent (decision 0496).
 */
export const trailJsonLd = (section: "work" | "journal", slug: string, title: string) =>
	breadcrumbList([
		{ label: m.portfolio_nav_home(), path: "/" },
		{ label: section === "work" ? m.portfolio_nav_work() : m.portfolio_nav_journal(), path: `/${section}` },
		{ label: title, path: `/${section}/${slug}` },
	]);
