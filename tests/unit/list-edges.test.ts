import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { arrayParam, booleanParam, dateParam, numberParam } from "@/lib/list/params";
import { parseSearch, stringifySearch } from "@/lib/list/url";
import { cursorOrder, cursorPaginate, decodeCursor, encodeCursor } from "@/server/db/list";
import { testCrud } from "@/server/db/schema";

/**
 * The list contract's edges, written for the mutants Stryker left alive (Part 9 Task 123a,
 * decision 0352): the params' exact values, numbers kept as numbers in a URL, the shapes a
 * cursor must have, and an ascending keyset page.
 */

const dialect = new PgDialect();
const text = (sql: SQL | undefined) => (sql ? dialect.sqlToQuery(sql).sql : "");
const raw = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

describe("the params' exact values", () => {
	it("a blank or null number is not set", () => {
		expect(numberParam().parse("")).toBeUndefined();
		expect(numberParam().parse(null)).toBeUndefined();
		expect(numberParam().parse(0)).toBe(0);
	});

	it("an empty multi-value param is an empty list, even when the item allows an empty string", () => {
		expect(arrayParam(z.string()).parse("")).toEqual([]);
		expect(arrayParam(z.string()).parse(["", "a"])).toEqual(["", "a"]);
	});

	it("a boolean is true, false or not set, from text or a value", () => {
		expect(booleanParam().parse("true")).toBe(true);
		expect(booleanParam().parse(true)).toBe(true);
		expect(booleanParam().parse("false")).toBe(false);
		expect(booleanParam().parse(false)).toBe(false);
		expect(booleanParam().parse("yes")).toBeUndefined();
	});

	it("a date is the whole value, nothing before or after it", () => {
		expect(dateParam().parse("2026-11-30")).toBe("2026-11-30");
		expect(dateParam().parse("x2026-11-30")).toBeUndefined();
		expect(dateParam().parse("2026-11-30x")).toBeUndefined();
	});
});

describe("a URL's values", () => {
	it("keeps numbers, booleans and null as values, and text that only looks like a number as text", () => {
		expect(parseSearch("?page=5&neg=-2&on=true&none=null&price=1.50&big=1e3")).toEqual({
			page: 5,
			neg: -2,
			on: true,
			none: null,
			price: "1.50",
			big: "1e3",
		});
	});

	it("a list of numbers or booleans is repeated keys, as a form submits it", () => {
		expect(stringifySearch({ ids: [1, 2], on: [true] })).toBe("?ids=1&ids=2&on=true");
	});

	it("a list's only value that reads as other JSON is quoted, so it comes back as it was", () => {
		// One value is parsed alone: without quotes these came back as vip, [1] and {}.
		for (const value of ['"vip"', "[1]", "{}"]) {
			const read: Record<string, unknown> = parseSearch(stringifySearch({ tags: [value] }));
			const tags = arrayParam(z.string()).parse(read.tags);
			expect(tags).toEqual([value]);
		}
		// Plain words and numbers stay as a form writes them.
		expect(stringifySearch({ tags: ["2026"] })).toBe("?tags=2026");
		expect(stringifySearch({ tags: ["food"] })).toBe("?tags=food");
	});

	it("a list of objects is written as JSON, not repeated keys", () => {
		const search = { rules: [{ field: "a", op: "eq" }], page: 2 };
		const url = stringifySearch(search);
		expect(url).not.toContain("object");
		expect(parseSearch(url)).toEqual(search);
	});
});

describe("a cursor's shape", () => {
	it("is a pair of a string or number and an id, and nothing else", () => {
		expect(decodeCursor(raw([5, "id"]))).toEqual([5, "id"]);
		expect(decodeCursor(raw(["2026-11-30", "id"]))).toEqual(["2026-11-30", "id"]);
		expect(decodeCursor(raw([5, "id", "more"]))).toBeNull();
		expect(decodeCursor(raw([5]))).toBeNull();
		expect(decodeCursor(raw([5, 6]))).toBeNull();
		expect(decodeCursor(raw({ 0: 5, 1: "id", length: 2 }))).toBeNull();
		expect(decodeCursor(raw([null, "id"]))).toBeNull();
		expect(decodeCursor(raw([true, "id"]))).toBeNull();
		expect(decodeCursor(raw([[1], "id"]))).toBeNull();
		expect(decodeCursor(undefined)).toBeNull();
		expect(decodeCursor("")).toBeNull();
	});
});

describe("a keyset page", () => {
	const rows = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `r${index}`, key: index }));
	const run = (direction: "asc" | "desc", cursor: string | undefined, found: number) => {
		const seen: { after?: SQL | undefined; limit?: number } = {};
		const page = cursorPaginate(
			{
				cursor,
				limit: 2,
				column: testCrud.publishedAt,
				id: testCrud.id,
				direction,
				rows: async (after, limit) => {
					seen.after = after;
					seen.limit = limit;
					return rows(found);
				},
				key: (row) => row.key,
			},
			(row) => row.id,
		);
		return { page, seen };
	};

	it("asks for one row more than the page, and keeps the page to its limit", async () => {
		const { page, seen } = run("desc", undefined, 3);
		expect(await page).toEqual({ items: ["r0", "r1"], nextCursor: encodeCursor(1, "r1") });
		expect(seen.limit).toBe(3);
		expect(seen.after).toBeUndefined();
	});

	it("has no next page when exactly the limit came back", async () => {
		expect(await run("desc", undefined, 2).page).toEqual({ items: ["r0", "r1"], nextCursor: null });
	});

	it("starts after the cursor: below it going down, above it going up", async () => {
		const cursor = encodeCursor(7, "r7");
		const down = run("desc", cursor, 0);
		await down.page;
		expect(text(down.seen.after)).toContain(") < (");
		const up = run("asc", cursor, 0);
		await up.page;
		expect(text(up.seen.after)).toContain(") > (");
	});

	it("orders by the column, then the id, both one way", () => {
		const order = (direction: "asc" | "desc") =>
			cursorOrder(testCrud.publishedAt, testCrud.id, direction).map((part) => text(part));
		expect(order("asc")).toEqual(['"test_crud"."publishedAt" asc', '"test_crud"."id" asc']);
		expect(order("desc")).toEqual(['"test_crud"."publishedAt" desc', '"test_crud"."id" desc']);
	});
});
