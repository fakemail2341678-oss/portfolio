import { z } from "zod";
import { cursorParam, enumParam, pageParam, pageSizeParam, resolvedPageSize, searchParam } from "@/lib/list/params";

/**
 * Schema pieces every feature's search.ts and schema.ts use (docs/guides/crud.md).
 * Light on purpose: route files import search.ts, so this is in every page's
 * JavaScript (decision 0151).
 *
 * Server-function inputs are strict (`z.strictObject`): an unknown key is a
 * mistake, refused with VALIDATION (zodInput). URL search schemas never are: links carry
 * keys the page doesn't know (utm tags), which must still open it.
 */

/** One record by id: a server function's input, and a `$id` route's path params. */
export const idSchema = z.strictObject({ id: z.uuid() });

/**
 * The id a create may bring, made on the client (`newId`, a UUIDv7; decision 0304): the
 * optimistic row is then the final row, and the same create sent twice makes one row
 * (`insertOnce`). Optional in a create's input: a create without one gets the database's.
 */
export const clientIdSchema = () => z.uuidv7();

/**
 * A timestamp in a DTO: a Date in the row the repository read, an ISO string on
 * the wire. Parsing a row with the DTO schema turns one into the other, so
 * repositories don't write `toISOString()` by hand:
 *
 *   export const projectListItemSchema = z.object({ id: z.string(), title: z.string(), updatedAt: isoDateTime() });
 *   export type ProjectListItem = z.output<typeof projectListItemSchema>;   // updatedAt: string
 *   rows.map((row) => projectListItemSchema.parse(row))                        // picks the fields, converts the dates
 */
export const isoDateTime = () =>
	z.codec(z.date(), z.iso.datetime(), {
		decode: (date) => date.toISOString(),
		encode: (iso) => new Date(iso),
	});

// learn:start list
/**
 * A list page's URL contract: the search params (`q`, the feature's filters,
 * `sort`, `page`, `pageSize`), the list server function's input built from them,
 * their defaults and the filter keys. The first sort is the default. `pageSizes` are the
 * sizes it accepts: PAGE_SIZES (the rows-per-page picker), or the one size of a card grid.
 *
 *   export const projectList = listSchema({
 *     sorts: ["-updated", "updated", "title", "-title"],
 *     filters: { status: enumParam(["all", ...PROJECT_STATUSES], "all") },
 *   });
 *   validateSearch: projectList.search          // the route
 *   .validator(zodInput(projectList.input))     // the server function
 */
export function listSchema<const TSorts extends readonly [string, ...string[]], TFilters extends z.ZodRawShape>({
	sorts,
	filters,
	pageSizes,
}: {
	sorts: TSorts;
	filters: TFilters;
	pageSizes?: ReadonlyArray<number>;
}) {
	const params = { q: searchParam(), ...filters, sort: enumParam(sorts, sorts[0]), page: pageParam() };
	const search = z.object({ ...params, pageSize: pageSizeParam(pageSizes) });
	return {
		search,
		/** What the list function receives: exactly the search, with the page size resolved (tableListInput). */
		input: z.strictObject({ ...params, pageSize: resolvedPageSize(pageSizes) }),
		/** Every param at its default: kept out of links (listSearch), and a test's starting input. */
		defaults: search.parse({}),
		/** What "Clear all" resets; sort and page size stay. */
		filterKeys: ["q", ...Object.keys(filters)] as ReadonlyArray<"q" | Extract<keyof TFilters, string>>,
	};
}
// learn:end list

/**
 * A feed's URL contract, the cursor contract (decision 0307): for lists read newest first a page
 * at a time, with no total and no page numbers (an activity log, a notification inbox, a long
 * history). The search params are `q`, the feature's filters and `after`, the cursor where the
 * page starts; the server answers a `CursorPage` (`cursorPaginate`, src/server/db/list.ts), each
 * page `limit` rows. Without JavaScript, "More" is a link to `?after=<cursor>`; with it, the next
 * page is added below (`useFeed`, `<FeedList>`).
 *
 *   export const eventFeed = feedSchema({ filters: { kind: enumParam(["all", ...KINDS], "all") } });
 *   validateSearch: eventFeed.search            // the route
 *   .validator(zodInput(eventFeed.input))       // the server function
 */
// learn:start feed
export function feedSchema<TFilters extends z.ZodRawShape>({
	filters,
	limit = 30,
}: {
	filters: TFilters;
	limit?: number;
}) {
	const params = { q: searchParam(), ...filters, after: cursorParam() };
	const search = z.object(params);
	return {
		search,
		/** What the feed function receives: exactly the search (an `after` it did not make is the first page). */
		input: z.strictObject(params),
		/** Every param at its default: kept out of links, and a test's starting input. */
		defaults: search.parse({}),
		/** What "Clear all" resets; a new search starts the feed again. */
		filterKeys: ["q", ...Object.keys(filters)] as ReadonlyArray<"q" | Extract<keyof TFilters, string>>,
		/** Rows per page: the server reads this many (and one more, to know whether there is a next page). */
		limit,
	};
}
// learn:end feed
