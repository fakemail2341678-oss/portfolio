import { fn } from "storybook/test";
import type { AdminSettings } from "../../../../src/features/marquee/admin/schema";

// Stand-ins for src/functions/marquee-admin/settings.ts.
export const MARQUEE_STORY_SETTINGS: AdminSettings = {
	region: "US",
	languages: ["en", "ne"],
	kidsCap: "PG",
	banner: { en: "", ne: "" },
	playbackEnabled: true,
	adsEnabled: true,
	cacheEpoch: 0,
	sourceOrder: "auto",
	updatedAt: "1",
};

export const getMarqueeSettings = fn(async (): Promise<AdminSettings> => MARQUEE_STORY_SETTINGS).mockName(
	"getMarqueeSettings",
);
export const updateMarqueeSettings = fn(async (): Promise<AdminSettings> => MARQUEE_STORY_SETTINGS).mockName(
	"updateMarqueeSettings",
);
export const setMarqueePlayback = fn(async (): Promise<AdminSettings> => MARQUEE_STORY_SETTINGS).mockName(
	"setMarqueePlayback",
);
export const setMarqueeAds = fn(async (): Promise<AdminSettings> => MARQUEE_STORY_SETTINGS).mockName("setMarqueeAds");
export const setMarqueeSourceOrder = fn(async (): Promise<AdminSettings> => MARQUEE_STORY_SETTINGS).mockName(
	"setMarqueeSourceOrder",
);
export const purgeMarqueeCache = fn(async (): Promise<AdminSettings> => MARQUEE_STORY_SETTINGS).mockName(
	"purgeMarqueeCache",
);
