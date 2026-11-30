import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
	ContinueRailData,
	ForYouData,
	HistoryData,
	LibraryFavouritesData,
	LibraryListData,
	MarqueeViewerData,
	SavedState,
	TitleProgressData,
} from "@/features/marquee/library/types";
import { zodInput } from "@/functions/_lib/validator";
import { isIsoDate } from "@/lib/i18n/date-only";
import { requireMarqueeUser, withMarqueeServices } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import * as saved from "@/server/marquee/library/saved";
import * as library from "@/server/marquee/library/service";
import { guestDeletesAt, profilesOf } from "@/server/marquee/profiles/service";

/**
 * Marquee's library (PLAN 12.5, decisions 0236 and 0240): progress, Continue watching and
 * marks, My List, ♥, likes, History and the home's personal rails, for anyone with a
 * session (guests included). Each runs `requireMarqueeUser` (the session
 * and the active profile) then `withMarqueeServices`; every service call acts on that
 * profile only (tests/server/marquee-access.test.ts).
 */

const locale = z.enum(locales);
const media = z.enum(["movie", "tv"]);
const tmdbId = z.number().int().positive().max(2_147_483_647);
const season = z.number().int().min(0).max(9_999);
const episode = z.number().int().min(1).max(99_999);
const seconds = z.number().min(0).max(86_400);
const titleInput = z.strictObject({ media, id: tmdbId });

const progressFields = {
	media,
	id: tmdbId,
	season: season.optional(),
	episode: episode.optional(),
	watched: seconds,
	duration: seconds.positive().nullable(),
};
const progressInput = z.strictObject({ ...progressFields, sourceId: z.uuid().nullable() });
const markInput = z.strictObject({
	media,
	id: tmdbId,
	scope: z.enum(["title", "season", "episode"]),
	season: season.optional(),
	episode: episode.optional(),
	watched: z.boolean(),
	locale,
});
const listQuery = {
	type: z.enum(["all", "movie", "tv"]),
	sort: z.enum(["added", "title", "year"]),
	page: z.number().int().min(1).max(500),
	locale,
};
const libraryInput = z.strictObject({ tab: z.enum(["list", "favourites"]), ...listQuery });
const listedInput = z.strictObject({ media, id: tmdbId, kind: z.enum(["watchlist", "favourite"]), on: z.boolean() });
const personInput = z.strictObject({ id: tmdbId, on: z.boolean() });
const rateInput = z.strictObject({ media, id: tmdbId, value: z.enum(["like", "dislike"]).nullable() });
const historyInput = z.strictObject({ page: z.number().int().min(1).max(1_000), locale });
const historyEntryInput = z.strictObject({
	media,
	id: tmdbId,
	day: z.string().refine(isIsoDate, "Not a day"),
});
const importInput = z.strictObject({
	entries: z.array(z.strictObject({ ...progressFields, updatedAt: z.number().int().positive() })).max(50),
});

export const getMarqueeViewer = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.handler(
		async ({ context }): Promise<MarqueeViewerData> => ({
			profile: {
				id: context.viewer.profile.id,
				name: context.viewer.profile.name,
				avatar: context.viewer.profile.avatar,
				kids: context.viewer.profile.kids,
				autoplay: context.viewer.profile.autoplay,
			},
			profiles: (await profilesOf(context.db, context.viewer.userId)).length,
			isGuest: context.viewer.isGuest,
			guestDeletesAt: context.viewer.isGuest ? await guestDeletesAt(context.db, context.viewer.userId) : null,
		}),
	);

export const getMarqueeContinue = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ locale })))
	.handler(({ data, context }): Promise<ContinueRailData> => library.continueWatching(context, data.locale));

export const getMarqueeTitleProgress = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(titleInput.extend({ locale }).strict()))
	.handler(
		({ data, context }): Promise<TitleProgressData> =>
			library.titleProgress(context, { media: data.media, id: data.id }, data.locale),
	);

export const setMarqueeProgress = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(progressInput))
	.handler(({ data, context }): Promise<{ saved: boolean }> => library.saveProgress(context, data));

export const setMarqueeWatched = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(markInput))
	.handler(({ data, context }): Promise<void> => library.mark(context, data, data.locale));

export const removeMarqueeContinue = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(titleInput))
	.handler(({ data, context }): Promise<void> => library.removeFromContinue(context, data));

export const rewatchMarqueeTitle = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(titleInput))
	.handler(({ data, context }): Promise<void> => library.rewatch(context, data));

/** The browser's progress from before the session, once. */
export const importMarqueeProgress = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(importInput))
	.handler(
		({ data, context }): Promise<{ imported: number }> =>
			library.importLocal(
				context,
				data.entries.map((entry) => ({ ...entry, sourceId: null })),
			),
	);

/** What the profile saved, for every page's buttons (the layout reads it for a session). */
export const getMarqueeSaved = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.handler(({ context }): Promise<SavedState> => saved.savedState(context));

/** + My List or ♥ on a title, or off. */
export const setMarqueeListed = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(listedInput))
	.handler(({ data, context }): Promise<void> => saved.setListed(context, data));

/** ♥ on a person, or off. */
export const setMarqueePersonFavourite = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(personInput))
	.handler(({ data, context }): Promise<void> => saved.setPersonFavourite(context, data));

/** Like, Not for me, or neither (null). */
export const rateMarqueeTitle = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(rateInput))
	.handler(({ data, context }): Promise<void> => saved.rate(context, data));

/** My List or ♥, a page at a time (♥ also lists the favourite people). */
export const getMarqueeLibrary = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(libraryInput))
	.handler(({ data, context }): Promise<LibraryListData | LibraryFavouritesData> => saved.libraryPage(context, data));

export const getMarqueeHistory = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(historyInput))
	.handler(({ data, context }): Promise<HistoryData> => saved.history(context, data.page, data.locale));

/** Takes one title's day out of History. */
export const removeMarqueeHistory = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(historyEntryInput))
	.handler(({ data, context }): Promise<void> => saved.removeHistory(context, data));

/** Clears History, and with it Continue watching. */
export const deleteMarqueeHistory = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.handler(({ context }): Promise<void> => saved.clearHistory(context));

/** The home's "Because you liked …" and "New from people you love". */
export const getMarqueeForYou = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ locale })))
	.handler(({ data, context }): Promise<ForYouData> => saved.forYou(context, data.locale));
