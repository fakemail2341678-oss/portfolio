import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { usePacedRefresh } from "@/hooks/use-paced-refresh";
import { useRevRefresh } from "@/hooks/use-rev-refresh";
import { tasklineKeys } from "../keys";
import { projectRevQueryOptions } from "../queries";

/** Runs `open` once the page is idle, so what the channel asks of the server comes after the first load. */
const whenIdle = (open: () => void): (() => void) => {
	if ("requestIdleCallback" in window) {
		const id = window.requestIdleCallback(open, { timeout: 3_000 });
		return () => window.cancelIdleCallback(id);
	}
	// timer: Safari has no requestIdleCallback, so the channel opens a second after the page.
	const id = setTimeout(open, 1_000);
	return () => clearTimeout(id);
};

// learn:start rev
/**
 * Keeps an open project page fresh (decisions 0209 and 0383). The project's `rev` is read again
 * when its live channel says something changed, every minute while the channel is connected (in
 * case a message went missing), every 10 s while it isn't or without the realtime service, and on
 * focus. When it is past the rev the page's data was read at, everything of the project is read
 * again (the board's collection follows its query), through the core's `useRevRefresh` (0313).
 * The first read is the loader's; this runs in the browser only, after it.
 */
export function useProjectFreshness(userId: string, ws: string, key: string, shownRev: number) {
	const queryClient = useQueryClient();
	const [connected, setConnected] = useState(false);
	// useQuery: the rev poll (0209) over the loader's first read; poll() waits a full interval before its first tick.
	const { data } = useQuery(projectRevQueryOptions(userId, ws, key, connected));
	// The poll, the channel, the tab's focus and a write of one's own can all find a moved rev within a second:
	// the project is read again once at once, and once more when they stop.
	useRevRefresh(
		data?.rev,
		() =>
			queryClient.invalidateQueries({
				queryKey: tasklineKeys.project(userId, ws, key),
				// The rev itself was just read: refetching it again would only repeat the question.
				predicate: (query) => query.queryKey.at(-1) !== "rev",
			}),
		shownRev,
	);
	// A burst of `changed` (a bulk edit, an import) asks for the rev twice, not once per message.
	const askAgain = usePacedRefresh(() =>
		queryClient.refetchQueries({ queryKey: projectRevQueryOptions(userId, ws, key).queryKey, exact: true }),
	);
	// learn:end rev

	const channel = data?.live?.channel;
	useEffect(() => {
		if (!channel) return;
		const revQuery = projectRevQueryOptions(userId, ws, key);
		let close: (() => void) | undefined;
		let stopped = false;
		const cancel = whenIdle(() => {
			const token = queryClient.getQueryData(revQuery.queryKey)?.live?.token;
			if (!token) return;
			import("../lib/live")
				.then(({ connectProjectLive }) =>
					connectProjectLive(
						{ channel, token },
						{
							onChange: askAgain,
							onStatus: (value) => {
								if (!stopped) setConnected(value);
							},
							renewToken: async () => {
								const next = await queryClient.query({ ...revQuery, staleTime: 0 });
								if (!next.live) throw new Error("The project's live channel is off");
								return next.live.token;
							},
						},
					),
				)
				.then(
					(closeChannel) => {
						if (stopped) closeChannel();
						else close = closeChannel;
					},
					// No channel: the page goes on polling every 10 s.
					() => {},
				);
		});
		return () => {
			stopped = true;
			cancel();
			close?.();
			setConnected(false);
		};
	}, [channel, userId, ws, key, queryClient, askAgain]);
}
