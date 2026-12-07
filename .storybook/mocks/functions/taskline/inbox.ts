import { fn } from "storybook/test";
import type { InboxItem, NotifySettingsView, UnreadCount } from "../../../../src/features/taskline/types";
import type { CursorPage } from "../../../../src/lib/list/paging";
import type { PushSettings } from "../../../../src/lib/push/schema";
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
/** Push isn't configured in Storybook: the switch renders nothing. */
export const getTasklinePushSettings = fn(async (): Promise<PushSettings> => ({ key: null, endpoints: [] })).mockName(
	"getTasklinePushSettings",
);
export const addTasklinePushSubscription = fn(
	async (): Promise<PushSettings> => ({ key: null, endpoints: [] }),
).mockName("addTasklinePushSubscription");
export const removeTasklinePushSubscription = fn(
	async (): Promise<PushSettings> => ({ key: null, endpoints: [] }),
).mockName("removeTasklinePushSubscription");
