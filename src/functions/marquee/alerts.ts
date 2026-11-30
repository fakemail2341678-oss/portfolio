import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { FollowingSchedule, InboxData } from "@/features/marquee/schedule/types";
import { zodInput } from "@/functions/_lib/validator";
import { requireMarqueeUser, withMarqueeServices } from "@/middleware/marquee";
import { locales } from "@/paraglide/runtime";
import { viewerToday } from "@/server/marquee/catalog/context";
import * as alerts from "@/server/marquee/notify/service";

/**
 * Marquee's alerts (Task 68, decision 0241): the bell, marking alerts read, and the
 * schedule's half for the profile (its followed series). Each runs `requireMarqueeUser`
 * then `withMarqueeServices`, and acts on the active profile only
 * (tests/server/marquee-access.test.ts).
 */

const locale = z.enum(locales);

export const getMarqueeInbox = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ locale })))
	.handler(({ data, context }): Promise<InboxData> => alerts.inbox(context, data.locale));

/** The bell's alerts read: `ids` (those it showed), or every one when null. */
export const setMarqueeInboxRead = createServerFn({ method: "POST" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ ids: z.array(z.uuid()).max(100).nullable() })))
	.handler(({ data, context }): Promise<void> => alerts.markRead(context, data.ids));

/** The followed series' episodes in the next 14 days, from today in the viewer's zone. */
export const getMarqueeFollowing = createServerFn({ method: "GET" })
	.middleware([requireMarqueeUser, withMarqueeServices])
	.validator(zodInput(z.strictObject({ locale })))
	.handler(
		({ data, context }): Promise<FollowingSchedule> => alerts.followingSchedule(context, data.locale, viewerToday()),
	);
