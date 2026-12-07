import { describe, expect, it } from "vitest";
import { exampleEventFeed } from "@/features/dev/examples/search";
import { listEvents } from "@/server/examples/feed";

const input = (patch: Partial<typeof exampleEventFeed.defaults> = {}) => ({ ...exampleEventFeed.defaults, ...patch });

describe("the feed example's events, by cursor", () => {
	it("reads every event once, newest first, a page at a time to the end", () => {
		const seen: string[] = [];
		let after: string | undefined;
		for (let pages = 0; pages < 100; pages++) {
			const page = listEvents(input({ after }), 25);
			seen.push(...page.items.map((event) => event.at));
			if (!page.nextCursor) break;
			after = page.nextCursor;
		}
		expect(seen).toHaveLength(1000);
		expect(new Set(seen).size).toBe(1000);
		expect([...seen].sort().reverse()).toEqual(seen);
	});

	it("keeps the filters on every page, and ends without a cursor", () => {
		const first = listEvents(input({ kind: "alert", q: "disk" }), 25);
		expect(first.items.every((event) => event.kind === "alert" && event.title.includes("Disk"))).toBe(true);
		const next = listEvents(input({ kind: "alert", q: "disk", after: first.nextCursor ?? undefined }), 25);
		expect(next.items.every((event) => event.kind === "alert")).toBe(true);
		expect(next.items[0]?.at).not.toBe(first.items[0]?.at);
		expect(listEvents(input({ q: "no such event" }), 25)).toEqual({ items: [], nextCursor: null });
	});

	it("a cursor it did not make is the first page", () => {
		expect(listEvents(input({ after: "bm90LWEtY3Vyc29y" }), 25)).toEqual(listEvents(input(), 25));
	});
});
