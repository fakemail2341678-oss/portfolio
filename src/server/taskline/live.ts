import "@tanstack/react-start/server-only";
import { waitUntil } from "@vercel/functions";
import type { ProjectLive } from "@/features/taskline/types";
import { afterRequest } from "@/server/http/request-scope";
import { errorFields, log } from "@/server/log";
import { mintAblyToken, publishAbly } from "@/server/realtime/ably";

/**
 * Live boards (decision 0383, docs/guides/taskline.md, "Freshness"). Every change to a project
 * bumps its `rev` in the change's transaction (src/server/taskline/rev.ts); the bump notes the
 * project here, and once the request has its answer (its transaction committed: `afterRequest`)
 * one message, `changed`, goes to the project's channel. An open page subscribed to it reads the
 * rev again at once, and refetches when it moved, as the poll did (0209).
 *
 * The message says nothing but that something changed: the page asks the server, which checks the
 * caller may still see the project. Browsers get a token that may only subscribe, to one project's
 * channel, for an hour. Without TASKLINE_REALTIME_KEY nothing is published and pages poll.
 */

/**
 * The realtime key, from the environment loaded when it is read, not at the top: `rev.ts` imports
 * this file, and component tests reach `rev.ts` through the server functions (jsdom has a window,
 * which env.ts refuses), as in src/server/http/request-scope.ts.
 */
const realtimeKey = async () => (await import("@/server/env")).serverEnv.TASKLINE_REALTIME_KEY;

export const LIVE_TOKEN_TTL_S = 3_600;

export const liveChannel = (projectId: string) => `taskline-project:${projectId}`;

/** A page's connection to its project's channel: subscribe only. Null without TASKLINE_REALTIME_KEY. */
export async function projectLive(projectId: string, now?: number): Promise<ProjectLive | null> {
	const key = await realtimeKey();
	if (!key) return null;
	const channel = liveChannel(projectId);
	const token = mintAblyToken(key, { capability: { [channel]: ["subscribe"] }, ttlS: LIVE_TOKEN_TTL_S }, now);
	return { token, channel };
}

/** One `changed` per project, in the background: a page that misses it still has the slow poll. */
const publishChanges = (projectIds: ReadonlySet<string>) => {
	waitUntil(publishEach(projectIds));
};

async function publishEach(projectIds: ReadonlySet<string>): Promise<void> {
	const key = await realtimeKey();
	if (!key) return;
	const each = [...projectIds].map(async (projectId) => {
		try {
			if (!(await publishAbly(key, liveChannel(projectId), { name: "changed" }))) {
				log("warn", "taskline live: publish refused", { projectId });
			}
		} catch (error) {
			log("warn", "taskline live: publish failed", { projectId, ...errorFields(error) });
		}
	});
	await Promise.all(each);
}

/**
 * The projects whose `rev` went up in this request: their open pages hear of it once the request
 * has answered. Outside a request (tests, scripts) it does nothing, and without the key nothing
 * is sent.
 */
export function noteProjectChange(projectIds: Iterable<string>): void {
	const changed = afterRequest("taskline:live", () => new Set<string>(), publishChanges);
	for (const projectId of projectIds) changed?.add(projectId);
}
