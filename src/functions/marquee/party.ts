import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PartyConnection, PartyJoin, PartyPulse } from "@/features/marquee/party/types";
import { titleParamsSchema } from "@/features/marquee/search";
import { zodInput } from "@/functions/_lib/validator";
import { requireMarqueeUser, withMarqueeServices } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import * as party from "@/server/marquee/party/service";
import { partyRealtime } from "@/server/marquee/party/token";

/**
 * Watch parties (Task 69a, decision 0243). Each runs `requireMarqueeUser` then
 * `withMarqueeServices`, with a session (guests allowed), and acts only on a party the
 * caller is in, or is joining with its code (tests/server/marquee-access.test.ts).
 */

const locale = z.enum(locales);
const code = z.string().regex(/^[\w-]{16}$/);
const episodeNumber = z.number().int().min(0).max(9_999);

const createInput = z.strictObject({
	media: z.enum(["movie", "tv"]),
	id: titleParamsSchema.shape.id,
	season: episodeNumber.optional(),
	episode: episodeNumber.min(1).max(99_999).optional(),
	position: z.number().min(0).max(172_800),
	locale,
});

const pulseInput = z.strictObject({
	code,
	report: z
		.strictObject({
			playing: z.boolean(),
			started: z.boolean(),
			position: z.number().min(0).max(172_800),
			at: z.number().int().positive(),
		})
		.nullable(),
});

export const createMarqueeParty = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(createInput))
	.handler(
		({ data, context }): Promise<{ code: string }> => party.createParty(context, partyRealtime(), data, data.locale),
	);

export const joinMarqueeParty = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ code, locale })))
	.handler(
		({ data, context }): Promise<PartyJoin> => party.joinParty(context, partyRealtime(), data.code, data.locale),
	);

/** A fresh token for the channel: the realtime service asks when the last one runs out. */
export const getMarqueePartyToken = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ code })))
	.handler(({ data, context }): Promise<PartyConnection> => party.partyToken(context, partyRealtime(), data.code));

export const pulseMarqueeParty = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(pulseInput))
	.handler(({ data, context }): Promise<PartyPulse> => party.pulseParty(context, data.code, data.report));

export const leaveMarqueeParty = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ code })))
	.handler(({ data, context }): Promise<void> => party.leaveParty(context, data.code));

export const setMarqueePartySource = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ code, sourceId: z.uuid() })))
	.handler(({ data, context }): Promise<void> => party.setPartySource(context, data.code, data.sourceId));

export const claimMarqueeParty = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ code })))
	.handler(({ data, context }): Promise<{ hostMemberId: string }> => party.takeOverParty(context, data.code));

export const stopMarqueeParty = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ code })))
	.handler(({ data, context }): Promise<void> => party.endPartyAsHost(context, data.code));
