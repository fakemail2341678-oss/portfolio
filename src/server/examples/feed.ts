import "@tanstack/react-start/server-only";
import {
	EXAMPLE_EVENT_KINDS,
	type ExampleEvent,
	type ExampleEventKind,
	type ExampleEventPage,
} from "@/features/dev/examples/schema";
import type { ExampleEventFeedInput } from "@/features/dev/examples/search";
import { decodeCursor, encodeCursor } from "@/server/db/list";

/**
 * The feed example's events: a thousand, fixed (ids and times), newest first, so the server and
 * the browser agree. Read a page at a time after a cursor, as `cursorPaginate` reads a table
 * (src/server/db/list.ts): the cursor is the last row's time and id, so a page costs the same
 * however deep it is, and an event added meanwhile shifts nothing.
 */

const COUNT = 1000;
const START = Date.UTC(2026, 10, 1, 9);
const MINUTE = 60_000;

const TITLES: Record<ExampleEventKind, ReadonlyArray<string>> = {
	deploy: ["Deployed the web app", "Deployed the API", "Rolled back the API", "Deployed the workers"],
	comment: ["Commented on the release notes", "Replied in the design review", "Commented on a pull request"],
	alert: ["Error rate above 1%", "Slow responses on /api/health", "Disk at 80% on the database"],
};

const events: ReadonlyArray<ExampleEvent> = Array.from({ length: COUNT }, (_, index) => {
	const kind = EXAMPLE_EVENT_KINDS[index % EXAMPLE_EVENT_KINDS.length] as ExampleEventKind;
	const titles = TITLES[kind];
	return {
		id: `00000000-0000-4000-9000-${String(index + 1).padStart(12, "0")}`,
		kind,
		title: `${titles[index % titles.length]} #${index + 1}`,
		// Seven minutes apart, the newest last in the array: reversed below.
		at: new Date(START + index * 7 * MINUTE).toISOString(),
	};
}).reverse();

/** Newest first: by time, then id, both descending (what the cursor holds). */
const isAfter = (event: ExampleEvent, [at, id]: readonly [string | number, string]) =>
	event.at < String(at) || (event.at === String(at) && event.id < id);

/** One page of the feed after `input.after`, `limit` events, with the cursor of the next page. */
export function listEvents(input: ExampleEventFeedInput, limit: number): ExampleEventPage {
	const q = input.q.toLowerCase();
	const cursor = decodeCursor(input.after);
	const matching = events.filter(
		(event) =>
			(input.kind === "all" || event.kind === input.kind) &&
			(!q || event.title.toLowerCase().includes(q)) &&
			(!cursor || isAfter(event, cursor)),
	);
	const items = matching.slice(0, limit);
	const last = items.at(-1);
	return { items, nextCursor: matching.length > limit && last ? encodeCursor(last.at, last.id) : null };
}
