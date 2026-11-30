import { fn } from "storybook/test";
import type { FollowingSchedule, InboxData } from "../../../../src/features/marquee/schedule/types";

// Stand-ins for src/functions/marquee/alerts.ts: nobody is signed in to the workshop, so nothing is followed.
export const getMarqueeInbox = fn(async (): Promise<InboxData> => ({ imageBase: "", items: [], unread: 0 })).mockName(
	"getMarqueeInbox",
);
export const setMarqueeInboxRead = fn(async () => ({ ok: true as const })).mockName("setMarqueeInboxRead");
export const getMarqueeFollowing = fn(
	async (): Promise<FollowingSchedule> => ({ imageBase: "", entries: [] }),
).mockName("getMarqueeFollowing");
