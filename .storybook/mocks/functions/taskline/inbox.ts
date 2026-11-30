import { fn } from "storybook/test";
import type { InboxItem, NotifySettingsView, UnreadCount } from "../../../../src/features/taskline/types";
import type { CursorPage } from "../../../../src/lib/list/paging";
import { sampleInbox, sampleNotifySettings, sampleUnread } from "../../taskline";

// Stand-ins for src/functions/taskline/inbox.ts.
export const listTasklineInbox = fn(async (): Promise<CursorPage<InboxItem>> => sampleInbox).mockName(
	"listTasklineInbox",
);
export const getTasklineUnread = fn(async (): Promise<UnreadCount> => sampleUnread).mockName("getTasklineUnread");
export const setTasklineNotificationsRead = fn(
	async (): Promise<UnreadCount> => ({ ...sampleUnread, unread: 0 }),
).mockName("setTasklineNotificationsRead");
export const getTasklineNotifySettings = fn(async (): Promise<NotifySettingsView> => sampleNotifySettings).mockName(
	"getTasklineNotifySettings",
);
export const setTasklineNotifySettings = fn(async (): Promise<NotifySettingsView> => sampleNotifySettings).mockName(
	"setTasklineNotifySettings",
);
