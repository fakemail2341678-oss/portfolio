import { useEffect } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { kharchaKeys } from "../../keys";
import { kharchaMutations } from "../../queries";
import type { ThreadTalk } from "../../types";

/**
 * Marks a thread read while it is on screen (Task 92): once the page shows lines from
 * others the caller hadn't read, its read mark moves to now and its notifications clear.
 * A write after the first paint, never part of it; preloading a link reads nothing.
 *
 * It waits for the server (decision 0328): nothing on the page shows it, only People's badge
 * and the bell, which it refreshes. A failure says nothing: the next visit marks it again.
 */
export function useMarkRead(userId: string, talk: Pick<ThreadTalk, "thread" | "unread">): void {
	const { mutate } = useCrudMutation(kharchaMutations.readThread(), {
		invalidate: [[...kharchaKeys.user(userId), "people"], kharchaKeys.home(userId), kharchaKeys.rev(userId)],
		onFailure: () => undefined,
	});
	useEffect(() => {
		if (talk.unread > 0) mutate(talk.thread);
	}, [talk.thread, talk.unread, mutate]);
}
