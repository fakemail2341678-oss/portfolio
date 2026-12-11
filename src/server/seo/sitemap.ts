import "@tanstack/react-start/server-only";
import { APPS, appPath } from "@/features/apps/lib/registry"; // @apps
import { CHAAL_SITEMAP } from "@/features/chaal/links"; // @chaal
import { KHARCHA_SITEMAP } from "@/features/kharcha/links"; // @kharcha
import { MARQUEE_SITEMAP } from "@/features/marquee/links"; // @marquee
import { localizedUrl } from "@/lib/seo";
import { baseLocale, type Locale, locales } from "@/paraglide/runtime";
import { marqueeSitemapEntries } from "@/server/marquee/catalog/sitemap"; // @marquee
import { listSitemap } from "@/server/portfolio/public"; // @portfolio
import type { Services } from "@/server/services";

// learn:start sources
/**
 * One indexable page: its de-localized path (the canonical one), when it last changed and,
 * when not every locale, the languages its content is written in (decision 0493).
 */
export type SitemapEntry = { path: string; lastmod?: Date | undefined; written?: ReadonlyArray<Locale> };

/** Features with public pages: each lists its own (`pnpm new:feature --public` adds one here). */
const SITEMAP_SOURCES: ReadonlyArray<(services: Pick<Services, "db">) => Promise<SitemapEntry[]>> = [
	marqueeSitemapEntries, // @marquee
	// @new-feature:sitemap
];
// learn:end sources

/** Text or an attribute value made safe inside XML: the sitemap and any other XML a route answers. */
export const escapeXml = (value: string) =>
	value.replace(/[<>&'"]/g, (char) => `&${{ "<": "lt", ">": "gt", "&": "amp", "'": "apos", '"': "quot" }[char]};`);

/**
 * Every indexable page: the same pages that seo() marks index (public, not a
 * search). Private pages (admin, auth, account, /dev, health, token links) never
 * appear here; they're noindex in their head. Features with public pages add
 * theirs from the database (SITEMAP_SOURCES).
 */
export async function sitemapEntries({ db }: Pick<Services, "db">): Promise<SitemapEntry[]> {
	const entries: SitemapEntry[] = [{ path: "/" }];
	// portfolio:start
	// learn:start portfolio
	// The portfolio: its pages, and its published projects and posts (decision 0176). A page
	// changed when what it shows did: the profile, and the newest project or post (decision 0343).
	const portfolio = await listSitemap(db);
	const profile = portfolio.profile ?? undefined;
	const newest = (rows: ReadonlyArray<{ updatedAt: Date }>, ...also: Array<Date | undefined>) =>
		[...rows.map((row) => row.updatedAt), ...also].reduce<Date | undefined>(
			(latest, date) => (date && (!latest || date > latest) ? date : latest),
			undefined,
		);
	// The home page shows the projects, the profile and the latest posts.
	entries[0] = { path: "/", lastmod: newest(portfolio.projects, profile, newest(portfolio.posts)) };
	entries.push(
		{ path: "/work", lastmod: newest(portfolio.projects) },
		...portfolio.projects.map((project) => ({
			path: `/work/${project.slug}`,
			lastmod: project.updatedAt,
			written: project.written,
		})),
		{ path: "/about", lastmod: profile },
		{ path: "/journal", lastmod: newest(portfolio.posts) },
		...portfolio.posts.map((post) => ({
			path: `/journal/${post.slug}`,
			lastmod: post.updatedAt,
			written: post.written,
		})),
		{ path: "/contact", lastmod: profile },
	);
	// learn:end portfolio
	// portfolio:end
	// The showcase apps' gallery and landings (decision 0187); what's inside an app is private.
	entries.push({ path: "/apps" }, ...APPS.map((app) => ({ path: appPath(app.slug) }))); // @apps
	entries.push({ path: "/app/taskline" }); // @taskline
	entries.push(...MARQUEE_SITEMAP.map((path) => ({ path }))); // @marquee
	entries.push(...CHAAL_SITEMAP.map((path) => ({ path }))); // @chaal
	entries.push(...KHARCHA_SITEMAP.map((path) => ({ path }))); // @kharcha
	for (const source of SITEMAP_SOURCES) entries.push(...(await source({ db })));
	return entries;
}

// learn:start xml
/**
 * sitemaps.org XML with one <url> per page per locale, each listing every
 * language version (hreflang en, ne and x-default), as Google documents for
 * localized pages. A page written in one language only is listed once, with
 * no alternates: its other address serves that language's text (decision 0493).
 */
export function sitemapXml(entries: ReadonlyArray<SitemapEntry>): string {
	const urls = entries.flatMap((entry) => {
		const written = entry.written ?? locales;
		const alternates =
			written.length < 2
				? ""
				: [
						...written.map((locale) => [locale, localizedUrl(entry.path, locale)] as const),
						["x-default", localizedUrl(entry.path, baseLocale)] as const,
					]
						.map(([lang, href]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}"/>`)
						.join("");
		const lastmod = entry.lastmod ? `<lastmod>${entry.lastmod.toISOString()}</lastmod>` : "";
		return written.map(
			(locale) => `<url><loc>${escapeXml(localizedUrl(entry.path, locale))}</loc>${lastmod}${alternates}</url>`,
		);
	});
	return [
		`<?xml version="1.0" encoding="UTF-8"?>`,
		`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
		...urls,
		"</urlset>",
		"",
	].join("\n");
}
// learn:end xml
