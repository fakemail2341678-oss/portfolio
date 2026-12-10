import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { pageWindow, paginateArray } from "@/lib/list/paging";
import {
	arrayParam,
	booleanParam,
	cursorParam,
	dateParam,
	enumParam,
	numberParam,
	pageParam,
	pageSizeParam,
	searchParam,
} from "@/lib/list/params";
import { parseSearch, stringifySearch } from "@/lib/list/url";
import { decodeCursor, encodeCursor } from "@/server/db/list";

/**
 * Property tests of the list contract (Part 9 Task 123): what holds for every input, not the
 * examples of list.test.ts. A failure prints the smallest input that breaks the property.
 */

// learn:start forgiving
/** What a hand-edited or stale URL can hold for one param: anything the router's parser gives. */
const urlValue = fc.oneof(
	fc.string(),
	fc.integer(),
	fc.double(),
	fc.boolean(),
	fc.constant(null),
	fc.constant(undefined),
	fc.array(fc.oneof(fc.string(), fc.integer())),
	fc.object(),
);

describe("list params are forgiving", () => {
	it("every param parses any value to its own domain, and never throws", () => {
		const sizes = [10, 20, 50];
		const sorts = ["name", "-name", "createdAt"] as const;
		fc.assert(
			fc.property(urlValue, (value) => {
				const q = searchParam(30).parse(value);
				expect(q.length).toBeLessThanOrEqual(30);
				expect(q).toBe(q.trim());

				const page = pageParam(500).parse(value);
				expect(Number.isInteger(page) && page >= 1 && page <= 500).toBe(true);

				const size = pageSizeParam(sizes).parse(value);
				expect(size === undefined || sizes.includes(size)).toBe(true);

				expect(sorts).toContain(enumParam(sorts, "name").parse(value));

				const number = numberParam({ min: 0, max: 1000 }).parse(value);
				expect(number === undefined || (Number.isFinite(number) && number >= 0 && number <= 1000)).toBe(true);

				const date = dateParam().parse(value);
				expect(date === undefined || /^\d{4}-\d{2}-\d{2}$/.test(date)).toBe(true);

				expect([true, false, undefined]).toContain(booleanParam().parse(value));

				const cursor = cursorParam().parse(value);
				expect(cursor === undefined || /^[\w-]{1,400}$/.test(cursor)).toBe(true);
			}),
		);
	});

	it("a multi-value param is a list of valid, distinct items, at most max", () => {
		const item = z.string().regex(/^[a-z]{1,8}$/);
		const tags = arrayParam(item, { max: 5 });
		fc.assert(
			fc.property(urlValue, (value) => {
				const parsed = tags.parse(value);
				expect(parsed.length).toBeLessThanOrEqual(5);
				expect(new Set(parsed).size).toBe(parsed.length);
				for (const entry of parsed) expect(item.safeParse(entry).success).toBe(true);
			}),
		);
	});
});
// learn:end forgiving

describe("a list's URL", () => {
	/**
	 * A filter value: ids, slugs and enum values, and text that reads as JSON in another spelling
	 * (`1.50` came back as "1.5" before `parseSearch` kept numbers exact).
	 */
	const filterValue = fc.oneof(
		fc.stringMatching(/^[\w.-]{1,12}$/),
		fc.double({ noNaN: true, noDefaultInfinity: true }).map((value) => value.toFixed(2)),
		fc.constantFrom("1e3", "1.0", "-0", "007", "true", "false", "null"),
	);

	it("gives back the same filters after the router writes and reads it", () => {
		const schema = z.object({
			q: searchParam(),
			tags: arrayParam(z.string().min(1)),
			page: pageParam(),
		});
		fc.assert(
			fc.property(
				fc.record({
					q: fc.string({ maxLength: 80 }).map((text) => text.trim()),
					tags: fc.uniqueArray(filterValue, { maxLength: 20 }),
					page: fc.integer({ min: 1, max: 10_000 }),
				}),
				(search) => {
					const url = stringifySearch(search);
					expect(schema.parse(parseSearch(url))).toEqual(search);
				},
			),
		);
	});
});

describe("page maths", () => {
	it("clamps any requested page into range and reads from inside it", () => {
		fc.assert(
			fc.property(
				fc.integer({ min: -5, max: 2000 }),
				fc.integer({ min: 1, max: 100 }),
				fc.nat({ max: 10_000 }),
				(page, pageSize, total) => {
					const window = pageWindow({ page, pageSize, total });
					expect(window.page).toBeGreaterThanOrEqual(1);
					expect(window.page).toBeLessThanOrEqual(window.pageCount);
					expect(window.offset).toBe((window.page - 1) * pageSize);
					if (total > 0) expect(window.offset).toBeLessThan(total);
				},
			),
		);
	});

	it("pages that together hold every item once, in order", () => {
		fc.assert(
			fc.property(fc.array(fc.nat(), { maxLength: 120 }), fc.integer({ min: 1, max: 25 }), (items, pageSize) => {
				const first = paginateArray(items, 1, pageSize);
				const pages = Array.from({ length: first.pageCount }, (_, index) => paginateArray(items, index + 1, pageSize));
				expect(pages.flatMap((page) => page.items)).toEqual(items);
				for (const page of pages) expect(page.total).toBe(items.length);
			}),
		);
	});
});

describe("a feed's cursor", () => {
	it("gives back the sort value and id it was made from", () => {
		fc.assert(
			fc.property(
				fc.oneof(fc.string({ maxLength: 40 }), fc.integer(), fc.double({ noNaN: true, noDefaultInfinity: true })),
				fc.uuid(),
				(value, id) => {
					expect(decodeCursor(encodeCursor(value, id))).toEqual([Object.is(value, -0) ? 0 : value, id]);
				},
			),
		);
	});

	it("a cursor the server made is one the URL accepts", () => {
		// The sort values of feeds: a timestamp as Postgres prints it, or a number.
		const timestamp = fc
			.date({ min: new Date("2000-01-01"), max: new Date("2100-01-01"), noInvalidDate: true })
			.map((date) => `${date.toISOString().replace("T", " ").replace("Z", "")}123+00`);
		fc.assert(
			fc.property(fc.oneof(timestamp, fc.integer()), fc.uuid(), (value, id) => {
				const cursor = encodeCursor(value, id);
				expect(cursorParam().parse(cursor)).toBe(cursor);
			}),
		);
	});

	it("anything else is the first page, never an error", () => {
		fc.assert(
			fc.property(fc.string(), (text) => {
				const decoded = decodeCursor(text);
				if (decoded) {
					expect(typeof decoded[1]).toBe("string");
					expect(["string", "number"]).toContain(typeof decoded[0]);
				}
			}),
		);
	});
});

describe("a multi-value param's edges", () => {
	it('drops an object whose String() throws, as a crafted URL can send (`?tags={"toString":{}}`)', () => {
		const tags = arrayParam(z.string().regex(/^[a-z]{1,8}$/));
		expect(tags.parse({ toString: {} })).toEqual([]);
		expect(tags.parse(["ok", { toString: {} }])).toEqual(["ok"]);
	});
});
