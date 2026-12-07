import { fn } from "storybook/test";
import type { PartyPageData } from "../../../../src/features/marquee/party/types";
import type { WatchPageData } from "../../../../src/features/marquee/player/lib/watch-types";

// Stand-ins for src/functions/marquee/watch.ts: the catalogue isn't configured in the workshop.
export const getMarqueeWatch = fn(async (): Promise<WatchPageData> => ({ configured: false })).mockName(
	"getMarqueeWatch",
);
export const getMarqueeParty = fn(async (): Promise<PartyPageData> => ({ configured: false })).mockName(
	"getMarqueeParty",
);
export const recordMarqueePlay = fn(async () => ({ ok: true as const })).mockName("recordMarqueePlay");
export const reportMarqueeProblem = fn(async () => ({ id: "" })).mockName("reportMarqueeProblem");
