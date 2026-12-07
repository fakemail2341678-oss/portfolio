import { describe, expect, it } from "vitest";
import { z } from "zod";
import { feedSchema, listSchema } from "@/lib/crud/schema";
import { bulkIdsSchema, pageWindow, paginateArray, parseSort } from "@/lib/list/paging";
import {
	cursorParam,
	dateParam,
	enumParam,
	pageParam,
	pageSizeParam,
	resolvedPageSize,
	searchParam,
} from "@/lib/list/params";
import { parseSearch } from "@/lib/list/url";

describe("list URL params", () => {
	const schema = z.object({
		q: searchParam(),
		sort: enumParam(["name", "-name"], "name"),
		page: pageParam(50),
		pageSize: pageSizeParam(),
	});

	it("fills defaults when params are absent", () => {
		expect(schema.parse({})).toEqual({ q: "", sort: "name", page: 1, pageSize: undefined });
	});

	it("coerces URL strings and trims the search", () => {
		expect(schema.parse({ q: "  momo ", sort: "-name", page: "3", pageSize: "50" })).toEqual({
			q: "momo",
			sort: "-name",
			page: 3,
			pageSize: 50,
		});
	});

	it("corrects invalid values instead of failing the page", () => {
		expect(schema.parse({ q: "x".repeat(200), sort: "bogus", page: "abc", pageSize: "7" })).toEqual({
			q: "",
			sort: "name",
			page: 1,
			pageSize: undefined,
		});
		expect(schema.parse({ page: "0" }).page).toBe(1);
		expect(schema.parse({ page: "51" }).page).toBe(1);
	});

	it("keeps a search the router read as a number or a word of JSON (a form without JavaScript)", () => {
		// `?q=2026` and `?q=true` reach the schema as 2026 and true (parseSearch).
		expect(schema.parse(parseSearch("?q=2026")).q).toBe("2026");
		expect(schema.parse(parseSearch("?q=true")).q).toBe("true");
		expect(schema.parse(parseSearch("?q=null")).q).toBe("null");
		expect(z.object({ after: cursorParam() }).parse(parseSearch("?after=12345")).after).toBe("12345");
	});

	it("takes only a calendar day that exists", () => {
		const dates = z.object({ from: dateParam() });
		expect(dates.parse({ from: "2026-02-28" }).from).toBe("2026-02-28");
		expect(dates.parse({ from: "2024-02-29" }).from).toBe("2024-02-29");
		// Date.parse rolls these over to March; Postgres refuses them.
		expect(dates.parse({ from: "2026-02-31" }).from).toBeUndefined();
		expect(dates.parse({ from: "2026-02-29" }).from).toBeUndefined();
		expect(dates.parse({ from: "2026-13-01" }).from).toBeUndefined();
	});

	it("the server input only accepts real page sizes", () => {
		expect(resolvedPageSize().safeParse(20).success).toBe(true);
		expect(resolvedPageSize().safeParse(7).success).toBe(false);
	});
});

describe("parseSort", () => {
	it("splits the direction prefix", () => {
		expect(parseSort("price")).toEqual({ field: "price", direction: "asc" });
		expect(parseSort("-price")).toEqual({ field: "price", direction: "desc" });
	});
});

describe("pageWindow", () => {
	it("computes the offset of a page", () => {
		expect(pageWindow({ page: 3, pageSize: 20, total: 95 })).toEqual({ page: 3, pageCount: 5, offset: 40, limit: 20 });
	});

	it("clamps a page past the end to the last page", () => {
		expect(pageWindow({ page: 9, pageSize: 20, total: 41 })).toMatchObject({ page: 3, pageCount: 3, offset: 40 });
	});

	it("an empty list still has one (empty) page", () => {
		expect(pageWindow({ page: 4, pageSize: 10, total: 0 })).toMatchObject({ page: 1, pageCount: 1, offset: 0 });
	});
});

describe("paginateArray", () => {
	const letters = ["a", "b", "c", "d", "e"];

	it("returns the requested slice with totals", () => {
		expect(paginateArray(letters, 2, 2)).toEqual({ items: ["c", "d"], total: 5, page: 2, pageCount: 3 });
	});

	it("clamps like the database lists do", () => {
		expect(paginateArray(letters, 10, 2)).toEqual({ items: ["e"], total: 5, page: 3, pageCount: 3 });
	});
});

describe("bulkIdsSchema", () => {
	const id = "6f1c0a52-0b6c-4c43-9a55-1f4a6f0d0001";

	it("accepts 1..max UUIDs", () => {
		expect(bulkIdsSchema(2).safeParse({ ids: [id] }).success).toBe(true);
	});

	it("rejects an empty list, too many ids or non-UUIDs", () => {
		expect(bulkIdsSchema(2).safeParse({ ids: [] }).success).toBe(false);
		expect(bulkIdsSchema(2).safeParse({ ids: [id, id, id] }).success).toBe(false);
		expect(bulkIdsSchema(2).safeParse({ ids: ["1; drop table"] }).success).toBe(false);
	});
});

describe("the cursor contract (feedSchema)", () => {
	const feed = feedSchema({ filters: { kind: enumParam(["all", "deploy"], "all") }, limit: 25 });

	it("reads q, the filters and the cursor from the URL, forgiving bad values", () => {
		expect(feed.search.parse({})).toEqual({ q: "", kind: "all", after: undefined });
		expect(feed.search.parse({ q: " disk ", kind: "deploy", after: "WyIxIiwiYSJd" })).toEqual({
			q: "disk",
			kind: "deploy",
			after: "WyIxIiwiYSJd",
		});
		expect(feed.search.parse({ kind: "nope", after: "not a cursor!" })).toEqual({
			q: "",
			kind: "all",
			after: undefined,
		});
		expect(feed.search.parse({ utm_source: "mail" })).toMatchObject({ q: "" });
	});

	it("takes exactly the search as the function's input, and says its page size and filter keys", () => {
		expect(feed.input.safeParse({ q: "", kind: "all" }).success).toBe(true);
		expect(feed.input.safeParse({ q: "", kind: "all", page: 2 }).success).toBe(false);
		expect(feed.limit).toBe(25);
		expect(feed.filterKeys).toEqual(["q", "kind"]);
		expect(feed.defaults).toEqual({ q: "", kind: "all", after: undefined });
	});

	it("a cursor is base64url, at most 400 characters", () => {
		expect(cursorParam().parse("abc_-09")).toBe("abc_-09");
		expect(cursorParam().parse("a".repeat(401))).toBeUndefined();
		expect(cursorParam().parse("a=b")).toBeUndefined();
	});
});

describe("the list contract's page sizes", () => {
	it("a card grid accepts its one size, a table the picker's", () => {
		const grid = listSchema({ sorts: ["-published"], filters: {}, pageSizes: [12] });
		expect(grid.search.parse({ pageSize: "12" }).pageSize).toBe(12);
		expect(grid.search.parse({ pageSize: "20" }).pageSize).toBeUndefined();
		expect(grid.input.safeParse({ ...grid.defaults, pageSize: 12 }).success).toBe(true);
		expect(grid.input.safeParse({ ...grid.defaults, pageSize: 20 }).success).toBe(false);
		const table = listSchema({ sorts: ["name"], filters: {} });
		expect(table.input.safeParse({ ...table.defaults, pageSize: 50 }).success).toBe(true);
	});
});
