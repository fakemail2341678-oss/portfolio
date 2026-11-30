import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AnimeWeekData } from "@/features/marquee/schedule/types";
import { zodInput } from "@/functions/_lib/validator";
import { withMarqueePublic } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import { animeWeekPage } from "@/server/marquee/catalog/schedule";

/**
 * The schedule's half for everyone (Task 68, decision 0241): anime airing in the week
 * from today in the viewer's zone. Starts with `withMarqueePublic`, so takedowns and a
 * kids' cap apply in catalog/service.ts.
 */

export const getMarqueeAnimeWeek = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(z.strictObject({ locale: z.enum(locales) })))
	.handler(({ data, context }): Promise<AnimeWeekData> => animeWeekPage(context.catalog, data.locale));
