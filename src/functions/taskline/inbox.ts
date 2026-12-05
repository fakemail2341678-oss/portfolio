import { createServerFn } from "@tanstack/react-start";
import { markReadInputSchema, notifySettingsInputSchema } from "@/features/taskline/schema";
import { inboxFeed } from "@/features/taskline/search";
import type { InboxItem, NotifySettingsView, UnreadCount } from "@/features/taskline/types";
import { zodInput } from "@/functions/_lib/validator";
import type { CursorPage } from "@/lib/list/paging";
import { type PushSettings, pushEndpointInputSchema, pushSubscriptionInputSchema } from "@/lib/push/schema";
import { requireTasklineUser, withTasklineServices } from "@/middleware/taskline";
import * as push from "@/server/push/service";
import * as inbox from "@/server/taskline/notify/inbox";

/**
 * The caller's inbox and notification settings (Task 50): their own rows only, across their
 * workspaces; and push on this device (decision 0380), their own subscriptions only.
 */

export const listTasklineInbox = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(inboxFeed.input))
	.handler(({ data, context }): Promise<CursorPage<InboxItem>> => inbox.listInbox(context, data));

/** What the sidebar's badge polls every minute. */
export const getTasklineUnread = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.handler(({ context }): Promise<UnreadCount> => inbox.unreadCount(context));

export const setTasklineNotificationsRead = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(markReadInputSchema))
	.handler(({ data, context }): Promise<UnreadCount> => inbox.markRead(context, data));

export const getTasklineNotifySettings = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.handler(({ context }): Promise<NotifySettingsView> => inbox.getNotifySettings(context));

export const setTasklineNotifySettings = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(notifySettingsInputSchema))
	.handler(({ data, context }): Promise<NotifySettingsView> => inbox.saveNotifySettings(context, data));

/** Whether push can be offered here, and which devices this sign-in turned on (decision 0380). */
export const getTasklinePushSettings = createServerFn({ method: "GET" })
	.middleware([requireTasklineUser, withTasklineServices])
	.handler(({ context }): Promise<PushSettings> => push.getPushSettings(context, "taskline"));

export const addTasklinePushSubscription = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(pushSubscriptionInputSchema))
	.handler(({ data, context }): Promise<PushSettings> => push.addPushSubscription(context, "taskline", data));

export const removeTasklinePushSubscription = createServerFn({ method: "POST" })
	.middleware([requireTasklineUser, withTasklineServices])
	.validator(zodInput(pushEndpointInputSchema))
	.handler(({ data, context }): Promise<PushSettings> => push.removePushSubscription(context, "taskline", data));
