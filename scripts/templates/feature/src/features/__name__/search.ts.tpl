{{#public}}
import { z } from "zod";
{{/public}}
{{^public}}
import type { z } from "zod";
{{/public}}
import { listSchema } from "@/lib/crud/schema";
{{#public}}
import { SLUG_PATTERN } from "@/lib/slug";
{{/public}}

/**
 * The URL contract of __Title__'s pages: search params, path params and the list
 * input they become. Route files import from here, never from ./schema.ts: route
 * options (validateSearch, params, loader) stay in the entry chunk (decision 0151).
 */

/** The admin list's preferences key (page size, hidden columns, saved views). */
export const __UPPER___TABLE_ID = "__name__";

/**
 * /admin/__name__: the search params, the list function's input, their defaults
 * and the filter keys. Add filters here.
 */
export const __camel__List = listSchema({
	sorts: ["-updated", "updated", "title", "-title"],
	filters: {},
});
export type __Pascal__Search = z.output<typeof __camel__List.search>;
export type __Pascal__ListInput = z.output<typeof __camel__List.input>;
{{#public}}

// ---------------------------------------------------------------------------
// Public side (/__name__)
// ---------------------------------------------------------------------------

export const __UPPER___PUBLIC_PAGE_SIZE = 12;

/**
 * /__name__'s URL contract (the list contract): a card grid of __UPPER___PUBLIC_PAGE_SIZE,
 * newest first, searched by `q`. Invalid values are corrected.
 */
export const __camel__PublicList = listSchema({
	sorts: ["-updated"],
	filters: {},
	pageSizes: [__UPPER___PUBLIC_PAGE_SIZE],
});
export const __camel__PublicSearchSchema = __camel__PublicList.search;
export type __Pascal__PublicSearch = z.output<typeof __camel__PublicSearchSchema>;
export type __Pascal__PublicListInput = z.output<typeof __camel__PublicList.input>;
export const __UPPER___PUBLIC_SEARCH_DEFAULTS = __camel__PublicList.defaults;

/** Slug route param; anything that isn't a valid slug can't exist. */
export const __camel__SlugParamSchema = z.object({ slug: z.string().max(80).regex(SLUG_PATTERN) });
{{/public}}
