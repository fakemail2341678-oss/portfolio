import type { z } from "zod";
import { feedSchema, listSchema } from "@/lib/crud/schema";
import { booleanParam, enumParam } from "@/lib/list/params";
import { EXAMPLE_EVENT_KINDS, EXAMPLE_PRIORITIES } from "./schema";

/** The URL contracts of the dev examples' lists (route files import this, not ./schema.ts). */

export const EXAMPLE_SORTS = ["-created", "created", "title", "-title"] as const;

/** The smallest page size a list accepts (PAGE_SIZES), so the 18 tasks make two pages. */
export const EXAMPLE_PAGE_SIZE = 10;

/** The list examples' URL contract (the list contract): `q`, the priority and status, sort and page. */
export const exampleTaskList = listSchema({
	sorts: EXAMPLE_SORTS,
	filters: { priority: enumParam(["all", ...EXAMPLE_PRIORITIES], "all"), done: booleanParam() },
});
/** URL search of the list examples. Invalid values are corrected. */
export const exampleTaskSearchSchema = exampleTaskList.search;
export type ExampleTaskSearch = z.output<typeof exampleTaskSearchSchema>;
/** What the list function receives: the search with its page size resolved. */
export type ExampleTaskListInput = z.output<typeof exampleTaskList.input>;
/** The list function's input for a search: the examples show pages of `EXAMPLE_PAGE_SIZE`. */
export const exampleTaskListInput = (search: ExampleTaskSearch): ExampleTaskListInput => ({
	...search,
	pageSize: search.pageSize ?? EXAMPLE_PAGE_SIZE,
});

export const EXAMPLE_SEARCH_DEFAULTS = { q: "", priority: "all", sort: "-created", page: 1 } as const;

/** The feed example's URL contract (the cursor contract): `q`, the kind, and `after`, 25 events a page. */
export const exampleEventFeed = feedSchema({
	filters: { kind: enumParam(["all", ...EXAMPLE_EVENT_KINDS], "all") },
	limit: 25,
});
export type ExampleEventSearch = z.output<typeof exampleEventFeed.search>;
export type ExampleEventFeedInput = z.output<typeof exampleEventFeed.input>;
