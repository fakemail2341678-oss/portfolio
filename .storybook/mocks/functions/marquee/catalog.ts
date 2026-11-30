import { fn } from "storybook/test";
import type { HubPageData, HubRailData } from "../../../../src/features/marquee/home/types";
import type {
	CollectionPageData,
	CreditsPageData,
	CuratedPageData,
	PersonPageData,
	SeasonData,
	SurpriseTarget,
	TitlePageData,
} from "../../../../src/features/marquee/title/types";

// Stand-ins for src/functions/marquee/catalog.ts: the catalogue isn't configured in the workshop.
export const getMarqueeHub = fn(async (): Promise<HubPageData> => ({ configured: false })).mockName("getMarqueeHub");
export const getMarqueeRail = fn(async (): Promise<HubRailData> => ({ imageBase: "", titles: null })).mockName(
	"getMarqueeRail",
);
export const getMarqueeTitle = fn(async (): Promise<TitlePageData> => ({ configured: false })).mockName(
	"getMarqueeTitle",
);
export const getMarqueeSeason = fn(async (): Promise<SeasonData> => ({ configured: false })).mockName(
	"getMarqueeSeason",
);
export const getMarqueeCredits = fn(async (): Promise<CreditsPageData> => ({ configured: false })).mockName(
	"getMarqueeCredits",
);
export const getMarqueePerson = fn(async (): Promise<PersonPageData> => ({ configured: false })).mockName(
	"getMarqueePerson",
);
export const getMarqueeCollection = fn(async (): Promise<CollectionPageData> => ({ configured: false })).mockName(
	"getMarqueeCollection",
);
export const getMarqueeCurated = fn(async (): Promise<CuratedPageData> => ({ configured: false })).mockName(
	"getMarqueeCurated",
);
export const getMarqueeSurprise = fn(async (): Promise<SurpriseTarget> => null).mockName("getMarqueeSurprise");
export const getMarqueeBanner = fn(async (): Promise<{ en: string; ne: string } | null> => null).mockName(
	"getMarqueeBanner",
);
export const getMarqueeAds = fn(async (): Promise<boolean> => true).mockName("getMarqueeAds");
