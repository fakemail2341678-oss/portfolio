import "@tanstack/react-start/server-only";
import { createJobQueue, type JobQueue } from "@/lib/job-queue";

/**
 * "Only make one request at a time" (Lichess's API rules, PLAN 13.4). Each lane runs its
 * calls one after another, in order, on this server instance: `public` for everything
 * without a token, and two per connection: `user:<id>` for reads and writes, `play:<id>`
 * for moves, so a move never waits behind a slow read. Streams don't take a lane: they stay
 * open for minutes, and Lichess expects them alongside the calls.
 */
export type LichessHost = "api" | "explorer" | "tablebase";

export type LaneKey = "public" | `user:${string}` | `play:${string}`;

export const userLane = (connectionId: string): LaneKey => `user:${connectionId}`;
export const playLane = (connectionId: string): LaneKey => `play:${connectionId}`;

/** A lane's kind, for logs and the health page: never the connection it belongs to. */
export const laneKind = (lane: LaneKey): "public" | "user" | "play" =>
	lane === "public" ? "public" : lane.startsWith("play:") ? "play" : "user";

/**
 * A lane's cooldown key: the public lane's own, or the connection's (its two lanes share one).
 * The explorer and the tablebase are other servers with limits of their own: one of them
 * asking to wait says nothing about lichess.org, where the moves are played.
 */
export const cooldownKey = (lane: LaneKey, host: LichessHost = "api"): string => {
	const key = lane === "public" ? "public" : `conn:${lane.split(":")[1]}`;
	return host === "api" ? key : `${host}:${key}`;
};

export type Lanes = {
	run: <T>(lane: LaneKey, task: () => Promise<T>) => Promise<T>;
	/** Lanes with a call running or waiting (for the lab and tests). */
	busy: () => number;
};

export function createLanes(): Lanes {
	// A lane is a queue of one (TanStack Pacer's, through `createJobQueue`, decision 0299): made
	// by its first call and dropped when its last one settles. The next call starts when this
	// one settles, however it settles.
	const lanes = new Map<LaneKey, { queued: JobQueue; calls: number }>();
	return {
		busy: () => lanes.size,
		run: <T>(lane: LaneKey, task: () => Promise<T>) => {
			const entry = lanes.get(lane) ?? { queued: createJobQueue(1), calls: 0 };
			lanes.set(lane, entry);
			entry.calls += 1;
			return entry.queued(task).finally(() => {
				entry.calls -= 1;
				if (entry.calls === 0 && lanes.get(lane) === entry) lanes.delete(lane);
			});
		},
	};
}
