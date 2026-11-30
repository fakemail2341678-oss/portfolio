import { createServerFn } from "@tanstack/react-start";
import { markReadInputSchema, notifySettingsInputSchema } from "@/features/taskline/schema";
import { inboxFeed } from "@/features/taskline/search";
import type { InboxItem, NotifySettingsView, UnreadCount } from "@/features/taskline/types";
import { zodInput } from "@/functions/_lib/validator";
import type { CursorPage } from "@/lib/list/paging";
import { requireTasklineUser, withTasklineServices } from "@/middleware/taskline";
import * as inbox from "@/server/taskline/notify/inbox";

/** The caller's inbox and notification settings (Task 50): their own rows only, across their workspaces. */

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
