import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PartyPageData } from "@/features/marquee/party/types";
import { MARQUEE_BANDS, MARQUEE_REPORT_KINDS } from "@/features/marquee/player/lib/playback";
import type { WatchPageData } from "@/features/marquee/player/lib/watch-types";
import { MARQUEE_TYPES, titleParamsSchema } from "@/features/marquee/search";
import { zodInput } from "@/functions/_lib/validator";
import { withMarqueePublic } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import { partyFor, recordPlayback, reportFor, watchFor } from "@/server/marquee/player/service";

/**
 * The watch page's functions (PLAN 12.5, decision 0236): open to everyone, like the
 * catalogue, each starting with `withMarqueePublic` (takedowns and the kill switch apply).
 * A playback's measurements and *Report a problem* are writes a visitor without a
 * session can make, so both are rate limited per user or IP.
 */

const locale = z.enum(locales);
const episodeNumber = z.number().int().min(0).max(9_999);
const media = z.enum(["movie", "tv"]);
const playbackId = z.uuid();

const watchInput = titleParamsSchema
	.extend({ season: episodeNumber.optional(), episode: episodeNumber.min(1).max(99_999).optional(), locale })
	.strict();

const playInput = z.strictObject({
	playbackId,
	sourceId: z.uuid(),
	media,
	id: titleParamsSchema.shape.id,
	season: episodeNumber.optional(),
	episode: episodeNumber.min(1).max(99_999).optional(),
	failed: z.boolean(),
	failReason: z.string().max(200).optional(),
	startMs: z.number().int().min(0).max(600_000).nullable(),
	stallCount: z.number().int().min(0).max(10_000),
	stallMs: z.number().int().min(0).max(86_400_000),
	watchedS: z.number().int().min(0).max(86_400),
	switchedAway: z.boolean(),
	band: z.enum(MARQUEE_BANDS),
	inParty: z.boolean().optional(),
});

const reportInput = z.strictObject({
	kind: z.enum(MARQUEE_REPORT_KINDS),
	media,
	id: titleParamsSchema.shape.id,
	season: episodeNumber.optional(),
	episode: episodeNumber.min(1).max(99_999).optional(),
	sourceId: z.uuid().nullable(),
	note: z.string().max(1_000),
});

export const getMarqueeWatch = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(watchInput))
	.handler(
		({ data, context }): Promise<WatchPageData> =>
			watchFor(
				context,
				{ media: MARQUEE_TYPES[data.type], id: data.id, season: data.season, episode: data.episode },
				data.locale,
			),
	);

/**
 * A party's page (Task 69a, decision 0243), for anyone holding its link: what's playing, in
 * the viewer's language and under their cap. Joining is `joinMarqueeParty`, which needs a session.
 */
export const getMarqueeParty = createServerFn({ method: "GET" })
	.middleware([withMarqueePublic])
	.validator(zodInput(z.strictObject({ code: z.string().regex(/^[\w-]{16}$/), locale })))
	.handler(({ data, context }): Promise<PartyPageData> => partyFor(context, data.code, data.locale));

/**
 * A playback's measurements (`pd_play`), sent as it starts, fails, is left or ends. A
 * playback that has just failed also counts against its source on this title (decision
 * 0238), within its own limit; past it, the failure still counts in the daily rollup.
 */
export const recordMarqueePlay = createServerFn({ method: "POST" })
	.middleware([withMarqueePublic])
	.validator(zodInput(playInput))
	.handler(({ data, context }): Promise<void> => recordPlayback(context, data));

/** *Report a problem*, with the `ads` kind among the rest. */
export const reportMarqueeProblem = createServerFn({ method: "POST" })
	.middleware([withMarqueePublic])
	.validator(zodInput(reportInput))
	.handler(({ data, context }): Promise<{ id: string }> => reportFor(context, data));
