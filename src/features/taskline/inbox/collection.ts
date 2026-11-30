import type { InfiniteData } from "@tanstack/react-query";
import { collectionPer, crudCollection } from "@/lib/crud/collection";
import type { CursorPage } from "@/lib/list/paging";
import { tasklineKeys } from "../keys";
import type { InboxItem } from "../types";

/**
 * The caller's inbox as a TanStack DB collection (decision 0325): every loaded page of every
 * search of the feed. Marking a notice read or unread, or all of them read, shows at once; the
 * count is the server's, read again after the write (PLAN 15.6: totals wait).
 */
export const inboxRows = collectionPer((userId: string) =>
	crudCollection<InboxItem>(
		`taskline-inbox:${userId}`,
		[...tasklineKeys.inbox(userId), "feed"],
		(cached) => (cached as InfiniteData<CursorPage<InboxItem>> | undefined)?.pages?.flatMap((page) => page.items) ?? [],
	),
);
