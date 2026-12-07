import { createServerFn } from "@tanstack/react-start";
import {
	type AdminSettings,
	adsInputSchema,
	playbackInputSchema,
	settingsInputSchema,
	sourceOrderModeInputSchema,
} from "@/features/marquee/admin/schema";
import { zodInput } from "@/functions/_lib/validator";
import { requirePermission } from "@/middleware/auth";
import { withServices } from "@/middleware/services";
import { marqueeAdmin } from "@/server/marquee/admin/context";
import * as settings from "@/server/marquee/admin/settings";

/** /admin/marquee/settings and the kill switch: read with `marquee:read`, changed with `marquee:configure`, audited. */

export const getMarqueeSettings = createServerFn({ method: "GET" })
	.middleware([requirePermission("marquee:read"), withServices])
	.handler(({ context }): Promise<AdminSettings> => settings.getSettings(context));

export const updateMarqueeSettings = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(settingsInputSchema))
	.handler(({ data, context }): Promise<AdminSettings> => settings.updateSettings(marqueeAdmin(context), data));

export const setMarqueePlayback = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(playbackInputSchema))
	.handler(({ data, context }): Promise<AdminSettings> => settings.setPlayback(marqueeAdmin(context), data));

/** The ads' switch (decision 0347): off, no ad loads anywhere in Marquee. */
export const setMarqueeAds = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(adsInputSchema))
	.handler(({ data, context }): Promise<AdminSettings> => settings.setAds(marqueeAdmin(context), data));

/** The sources' order: automatic (the daily scores) or the admin's (decision 0238). */
export const setMarqueeSourceOrder = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.validator(zodInput(sourceOrderModeInputSchema))
	.handler(({ data, context }): Promise<AdminSettings> => settings.setSourceOrder(marqueeAdmin(context), data));

export const purgeMarqueeCache = createServerFn({ method: "POST" })
	.middleware([requirePermission("marquee:configure"), withServices])
	.handler(({ context }): Promise<AdminSettings> => settings.purgeCache(marqueeAdmin(context)));
