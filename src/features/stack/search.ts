import { z } from "zod";
import { listSchema } from "@/lib/crud/schema";
import { STACK_PAGE_SIZE, STACK_SORTS, type StackSort } from "./schema";

/** The /dev/stack URL contract (route files import this, not ./schema.ts). */

export const STACK_SEARCH_DEFAULTS = { q: "", sort: "name", page: 1 } as const satisfies {
	q: string;
	sort: StackSort;
	page: number;
};

/**
 * The /dev/stack URL contract (the list contract): `search` is the route's validateSearch, `input`
 * the listStack server function's, pages of STACK_PAGE_SIZE. `.default()` keeps params optional
 * in links; `.catch()` silently corrects invalid values (e.g. ?page=abc -> 1, ?sort=bogus -> "name").
 */
export const stackList = listSchema({
	sorts: STACK_SORTS,
	filters: {
		/** `?simulate=error` makes the server function throw, to exercise error handling. */
		simulate: z.enum(["error"]).optional().catch(undefined),
	},
	pageSizes: [STACK_PAGE_SIZE],
});
export const stackSearchSchema = stackList.search;

export type StackSearch = z.output<typeof stackSearchSchema>;
