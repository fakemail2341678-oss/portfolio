import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { HubPageData, HubRailData } from "@/features/marquee/home/types";
import {
	curatedParamSchema,
	idParamSchema,
	MARQUEE_HUBS,
	MARQUEE_TYPES,
	titleParamsSchema,
} from "@/features/marquee/search";
import type {
	CollectionPageData,
	CreditsPageData,
	CuratedPageData,
	PersonPageData,
	SeasonData,
	SurpriseTarget,
	TitlePageData,
} from "@/features/marquee/title/types";
import { zodInput } from "@/functions/_lib/validator";
import type { Localized } from "@/lib/i18n/localized";
import { withMarqueePublic } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import { catalogScope, marqueeAdsEnabled, marqueeBanner } from "@/server/marquee/catalog/context";
import { hubPage, hubRail } from "@/server/marquee/catalog/hubs";
import { collectionPage, curatedPage, personPage, surprise } from "@/server/marquee/catalog/people";
import { creditsPage, seasonPage, titlePage } from "@/server/marquee/catalog/title-page";

/**
 * Marquee's catalogue reads (PLAN 12.5, decision 0234): open to everyone, each starting
 * with `withMarqueePublic`. Takedowns and the cache epoch apply inside
 * src/server/marquee/catalog/service.ts, the only way in. The locale is an input, so a
 * client-side navigation reads the language of the page it goes to.
 */

const locale = z.enum(locales);
const page = z.enum(["home", ...MARQUEE_HUBS]);
const hubInput = z.strictObject({ page, locale });
const railInput = z.strictObject({
	page,
	rail: z.string().regex(/^[a-z0-9-]{1,40}$/),
	locale,
});
const titleInput = titleParamsSchema.extend({ locale }).strict();
const seasonInput = z.strictObject({
	id: titleParamsSchema.shape.id,
	season: z.number().int().min(0).max(9_999).optional(),
	page: z.number().int().min(1).max(999).optional(),
	locale,
});
const idInput = idParamSchema.extend({ locale }).strict();
const curatedInput = curatedParamSchema.extend({ locale }).strict();
const surpriseInput = z.strictObject({ from: page, locale });

export const getMarqueeHub = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(hubInput))
	.handler(
		({ data, context }): Promise<HubPageData> =>
			context.catalog
				? hubPage(context.catalog.services, catalogScope(context.catalog, data.locale), data.page)
				: Promise.resolve({ configured: false }),
	);

export const getMarqueeRail = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(railInput))
	.handler(
		({ data, context }): Promise<HubRailData> =>
			context.catalog
				? hubRail(context.catalog.services, catalogScope(context.catalog, data.locale), data.page, data.rail)
				: Promise.resolve({ imageBase: "", titles: null }),
	);

export const getMarqueeTitle = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(titleInput))
	.handler(
		({ data, context }): Promise<TitlePageData> =>
			context.catalog
				? titlePage(
						context.catalog.services,
						catalogScope(context.catalog, data.locale),
						MARQUEE_TYPES[data.type],
						data.id,
					)
				: Promise.resolve({ configured: false }),
	);

export const getMarqueeSeason = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(seasonInput))
	.handler(
		({ data, context }): Promise<SeasonData> =>
			context.catalog
				? seasonPage(context.catalog.services, catalogScope(context.catalog, data.locale), data.id, data)
				: Promise.resolve({ configured: false }),
	);

export const getMarqueeCredits = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(titleInput))
	.handler(
		({ data, context }): Promise<CreditsPageData> =>
			context.catalog
				? creditsPage(
						context.catalog.services,
						catalogScope(context.catalog, data.locale),
						MARQUEE_TYPES[data.type],
						data.id,
					)
				: Promise.resolve({ configured: false }),
	);

export const getMarqueePerson = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(idInput))
	.handler(
		({ data, context }): Promise<PersonPageData> =>
			context.catalog
				? personPage(context.catalog.services, catalogScope(context.catalog, data.locale), data.id)
				: Promise.resolve({ configured: false }),
	);

export const getMarqueeCollection = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(idInput))
	.handler(
		({ data, context }): Promise<CollectionPageData> =>
			context.catalog
				? collectionPage(context.catalog.services, catalogScope(context.catalog, data.locale), data.id)
				: Promise.resolve({ configured: false }),
	);

/** A collection the admin put together, at /app/marquee/c/{slug} (decision 0242). */
export const getMarqueeCurated = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(curatedInput))
	.handler(
		({ data, context }): Promise<CuratedPageData> =>
			context.catalog
				? curatedPage(context.catalog.services, catalogScope(context.catalog, data.locale), data.slug)
				: Promise.resolve({ configured: false }),
	);

/** A random title for "Surprise me", from the page's good lists; null without a catalogue or a title. */
export const getMarqueeSurprise = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(surpriseInput))
	.handler(
		({ data, context }): Promise<SurpriseTarget> =>
			context.catalog
				? surprise(context.catalog.services, catalogScope(context.catalog, data.locale), data.from)
				: Promise.resolve(null),
	);

/**
 * The admin's notice under Marquee's top mask (decision 0237), null when there's none. From
 * the settings the controls cache, so it needs no catalogue: it shows without TMDB too.
 */
export const getMarqueeBanner = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.handler((): Promise<Localized | null> => marqueeBanner());

/** Whether the admin lets ads run (decision 0347): the layout reads it, so the first paint knows. */
export const getMarqueeAds = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.handler((): Promise<boolean> => marqueeAdsEnabled());
