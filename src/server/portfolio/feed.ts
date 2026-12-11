import "@tanstack/react-start/server-only";
import { JOURNAL_FEED_PATH } from "@/features/portfolio/constants";
import { clientEnv } from "@/lib/env/client";
import { absoluteUrl, localizedUrl } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { baseLocale, type Locale, locales, localizeHref } from "@/paraglide/runtime";
import type { Db } from "@/server/db/types";
import { escapeXml } from "@/server/seo/sitemap";
import { type FeedPost, listFeed } from "./public";

/**
 * The journal's Atom feed (RFC 4287, decision 0497): one per language, at /feed.xml and
 * /ne/feed.xml. It lists the newest published posts with their excerpt, not their body: a
 * reader opens the article on the site. robots.txt names each as a sitemap.
 */

/** Every address the feed answers at, one per language. */
export const journalFeedPaths = (): string[] => locales.map((locale) => localizeHref(JOURNAL_FEED_PATH, { locale }));

/** The feed's language, from the address it was asked at; the base locale for any other. */
export const feedLocale = (path: string): Locale =>
	locales.find((locale) => localizeHref(JOURNAL_FEED_PATH, { locale }) === path) ?? baseLocale;

/** Text made safe for XML: escaped, without the control characters XML 1.0 forbids (a reader rejects the whole feed). */
const xmlText = (value: string) =>
	escapeXml(
		[...value]
			.filter((char) => {
				const code = char.codePointAt(0) ?? 0;
				return code >= 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
			})
			.join(""),
	);

/** A post's address: in the feed's language when the post is written in it, else its canonical English one (0493). */
const postUrl = (post: FeedPost, locale: Locale) =>
	localizedUrl(`/journal/${post.slug}`, post.written.includes(locale) ? locale : baseLocale);

function entry(post: FeedPost, locale: Locale): string {
	const url = xmlText(postUrl(post, locale));
	return [
		`<entry${post.lang ? ` xml:lang="${post.lang}"` : ""}>`,
		`<id>${url}</id>`,
		`<title>${xmlText(post.title)}</title>`,
		`<link rel="alternate" type="text/html" href="${url}"/>`,
		`<published>${post.published.toISOString()}</published>`,
		`<updated>${post.updated.toISOString()}</updated>`,
		`<summary>${xmlText(post.excerpt)}</summary>`,
		...post.tags.map((tag) => `<category term="${xmlText(tag)}"/>`),
		"</entry>",
	].join("");
}

/**
 * The feed in one language. Its `updated` is the newest post's last edit (the Unix epoch
 * while nothing is published: Atom requires the element); its author is the profile's name.
 */
export async function journalFeed(db: Db, locale: Locale): Promise<string> {
	const { author, posts } = await listFeed(db, locale);
	const self = xmlText(localizedUrl(JOURNAL_FEED_PATH, locale));
	const siteName = clientEnv.VITE_APP_TITLE;
	const updated = posts.reduce((latest, post) => (post.updated > latest ? post.updated : latest), new Date(0));
	return [
		`<?xml version="1.0" encoding="utf-8"?>`,
		`<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${locale}">`,
		`<id>${self}</id>`,
		`<title>${xmlText(`${m.portfolio_journal_title({}, { locale })} · ${siteName}`)}</title>`,
		`<subtitle>${xmlText(m.portfolio_journal_description({}, { locale }))}</subtitle>`,
		`<link rel="self" type="application/atom+xml" href="${self}"/>`,
		`<link rel="alternate" type="text/html" href="${xmlText(localizedUrl("/journal", locale))}"/>`,
		`<updated>${updated.toISOString()}</updated>`,
		`<author><name>${xmlText(author ?? siteName)}</name><uri>${xmlText(absoluteUrl("/"))}</uri></author>`,
		...posts.map((post) => entry(post, locale)),
		"</feed>",
		"",
	].join("\n");
}
