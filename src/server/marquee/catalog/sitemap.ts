import "@tanstack/react-start/server-only";
import { and, asc, eq, isNotNull, lte, sql } from "drizzle-orm";
import { titleSlug } from "@/features/marquee/lib/slug";
import { MARQUEE_PATHS } from "@/features/marquee/links";
import { pdBlockedTitle, pdCollection, pdCollectionItem, pdTitle } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import type { SitemapEntry } from "@/server/seo/sitemap";

/** Per media type: the top 500 titles in all. */
const PER_MEDIA = 250;

/**
 * Marquee's title pages in the sitemap: the most popular of each media type
 * from `pd_title` (the daily refresh ranks them), minus takedowns, at their canonical
 * address with the slug; and the published curated collections with a title (decision 0242).
 * A title has no `lastmod` (decision 0495): its page renders TMDB's details, which
 * `pd_title` doesn't keep, and `refreshedAt` moves every day whether they changed or not.
 */
export async function marqueeSitemapEntries({ db }: { db: Db }): Promise<SitemapEntry[]> {
	const rows = await db
		.select({ media: pdTitle.media, id: pdTitle.tmdbId, title: pdTitle.title })
		.from(pdTitle)
		.where(
			and(
				isNotNull(pdTitle.popularityRank),
				lte(pdTitle.popularityRank, PER_MEDIA),
				sql`not exists (select 1 from ${pdBlockedTitle} where ${pdBlockedTitle.media} = ${pdTitle.media} and ${pdBlockedTitle.tmdbId} = ${pdTitle.tmdbId})`,
			),
		)
		.orderBy(asc(pdTitle.media), asc(pdTitle.popularityRank));
	const collections = await db
		.select({ slug: pdCollection.slug, updatedAt: pdCollection.updatedAt })
		.from(pdCollection)
		.where(
			and(
				eq(pdCollection.published, true),
				sql`exists (select 1 from ${pdCollectionItem} where ${pdCollectionItem.collectionId} = ${pdCollection.id})`,
			),
		)
		.orderBy(asc(pdCollection.slug));
	return [
		...collections.map((row) => ({ path: MARQUEE_PATHS.curated(row.slug), lastmod: row.updatedAt })),
		...rows.map((row) => ({ path: MARQUEE_PATHS.title(row.media, row.id, titleSlug(row.title.en)) })),
	];
}
