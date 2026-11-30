import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { discoverSearchSchema, QUERY_MAX, searchPageSchema } from "@/features/marquee/search";
import type { DiscoverPageData, SearchPageData, SearchSuggestData } from "@/features/marquee/search/types";
import { zodInput } from "@/functions/_lib/validator";
import { withMarqueePublic } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import { catalogScope } from "@/server/marquee/catalog/context";
import { discoverPage } from "@/server/marquee/catalog/discover";
import { recordSearch, searchFor, suggestFor } from "@/server/marquee/catalog/search";

/**
 * Marquee's search and Discover (Task 66, decision 0239): open to everyone, each starting
 * with `withMarqueePublic`, so takedowns apply in catalog/service.ts. A search without a
 * session also counts against its own per-IP limit (`limitAnonymousSearch`).
 */

const locale = z.enum(locales);
const query = z.string().trim().min(1).max(QUERY_MAX);
const searchInput = z.strictObject({
	q: searchPageSchema.shape.q,
	tab: searchPageSchema.shape.tab,
	page: searchPageSchema.shape.page,
	locale,
});
const suggestInput = z.strictObject({ q: query, locale });
const discoverInput = discoverSearchSchema.extend({ locale }).strict();

export const getMarqueeSearch = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(searchInput))
	.handler(({ data, context }): Promise<SearchPageData> => searchFor(context, data));

/** The overlay's hits for what's typed. Never counted in the statistics. */
export const getMarqueeSuggest = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(suggestInput))
	.handler(({ data, context }): Promise<SearchSuggestData> => suggestFor(context, data.q, data.locale));

/**
 * Counts a search the search page showed (its first page, all kinds), for Task 69's overview.
 * It reads the answer the page just cached, so it doesn't count against the search limit
 * (an anonymous call over HTTP still does against the catalogue's).
 */
export const recordMarqueeSearch = createServerFn({ method: "POST" })
	.middleware([withMarqueePublic])
	.validator(zodInput(suggestInput))
	.handler(({ data, context }): Promise<void> => recordSearch(context, data.q, data.locale));

export const getMarqueeDiscover = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(discoverInput))
	.handler(
		({ data: { locale: pageLocale, ...filters }, context }): Promise<DiscoverPageData> =>
			context.catalog
				? discoverPage(context.catalog.services, catalogScope(context.catalog, pageLocale), filters)
				: Promise.resolve({ configured: false }),
	);
