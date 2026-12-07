import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { FriendThread, ThreadItem } from "../types";
import { type FriendRow, friendRow } from "./lib/friend-row";

/**
 * Kharcha's threads as TanStack DB collections (decisions 0305, 0328): each one's lines, read
 * from the thread's query. What the caller saves shows in it at once, through the write engine
 * (useCrudMutation): an expense, a payment or a comment, new ones at the end marked "saving",
 * edited ones changed in place, deleted ones gone; the balances follow from the same lines
 * (`predictGroup`, `predictFriend`). One collection per thread, so a new line shows only in
 * its own. Pages below the shell's `<DbScope>` import them, never a route or `queries.ts`.
 */

/** The collection descriptor of one group's thread (the same object every time, as DB needs). */
export const groupThreadRows = collectionPer((userId: string, groupId: string) =>
	crudCollection<ThreadItem>(`kharcha-group:${userId}:${groupId}`, kharchaKeys.groupThread(userId, groupId)),
);

/** The collection descriptor of the thread with one friend: what is between the two outside groups. */
export const friendThreadRows = collectionPer((userId: string, personId: string) =>
	crudCollection<ThreadItem>(`kharcha-friend:${userId}:${personId}`, kharchaKeys.friendThread(userId, personId)),
);

/** Every friend whose page the caller has read: a new name shows in the header at once. */
export const friendRows = collectionPer((userId: string) =>
	crudCollection<FriendRow>(`kharcha-friends:${userId}`, kharchaKeys.friendThreads(userId), (cached) => {
		const thread = cached as FriendThread | undefined;
		return thread?.friend ? [friendRow(thread.friend)] : [];
	}),
);
