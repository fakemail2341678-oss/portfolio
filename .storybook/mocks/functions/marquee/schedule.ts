import { fn } from "storybook/test";
import type { AnimeWeekData } from "../../../../src/features/marquee/schedule/types";

// Stand-in for src/functions/marquee/schedule.ts: the workshop has no catalogue.
export const getMarqueeAnimeWeek = fn(async (): Promise<AnimeWeekData> => ({ configured: false })).mockName(
	"getMarqueeAnimeWeek",
);
