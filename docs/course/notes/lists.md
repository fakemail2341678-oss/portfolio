# Shared libraries: the list

Notes for the module "Shared libraries and hooks", its first two lessons: the list's URL contract (`listSchema`, the params, the URL's text) and a page of rows (the page maths, `useListQuery`, `useListPage`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/lib/crud/schema.ts#list
<!-- lines: all -->

### `A list page's URL contract`

What one call returns: the search params, the server function's input built from the same params, their defaults and the keys "Clear all" resets. The first sort in the list is the default; `pageSizes` says which sizes the URL may ask for.

### `export const projectList = listSchema({` to `validateSearch: projectList.search`

How a feature calls it: its sorts, its filters (each a param from `params.ts`), and the route validating its search with the result.

### `.validator(zodInput(projectList.input))`

And the server function validating its input with the same contract, so the route and the function can't disagree on a param.

### `export function listSchema<`

`const TSorts` keeps the sorts as literals (`"-updated" | "title"`), so `sort` is typed as exactly those. `TFilters` is the feature's shape of filter params.

### /^\s*sorts,$/

The three options, destructured.

### `}: {`

Their types: at least one sort, the filters as a Zod shape, the page sizes optional.

### `const params = { q: searchParam()`

The params both schemas share: the search text, the feature's filters, the sort (the first is the default), the page.

### `const search = z.object({`

The route's schema: the params and an optional page size. Not strict: a link's unknown keys (utm tags) still open the page.

### `return {`

The contract. `search` first, for the route's `validateSearch`.

### `What the list function receives`

The function's input: strict, since its caller is the app's own code, and with the page size resolved (the URL's, else the saved one, else the default: `tableListInput`).

### `Every param at its default`

Parsing an empty object gives every default. Links leave out what equals it, so a fresh list's URL is bare; tests start from it.

### `What "Clear all" resets`

The search and the feature's filters. Sort and page size are how the user likes to read, not what they searched for, so they stay.

## src/lib/list/params.ts
<!-- lines: all -->

### `import { z } from "zod";`

Zod, the date check `dateParam` uses, and the page sizes the picker offers.

### `URL search and path params:`

The params every list's URL is built from. One schema validates the route's search and the function's input; the table, pagination, links and filter bar read and write exactly these.

### `/admin/test-crud?q=momo&status=draft`

A filter URL. It is the same with or without JavaScript, since a plain GET form submits exactly this.

### `- arrays are repeated keys`

The three rules: repeated keys for lists, an empty value means "not set", and every param forgiving: a bad value becomes the default instead of an error page.

### `A value the router read as JSON`

The router parses each value as JSON, so `?q=2026` arrives as the number 2026. Only values it didn't write itself arrive that way: its own strings are quoted.

### `export const asTyped`

A number, a boolean or null back to its text; anything else as it was.

### `free-text search (trimmed`

`?q=`: the typed text, trimmed, at most 80 characters, `""` when absent or invalid.

### `where a feed's page starts`

`?after=`, the cursor contract's param: the server's opaque cursor, or nothing for the first page.

### `export const cursorParam = () =>`

A short base64url string or undefined; anything else, undefined: the first page.

### `1-based page number`

`?page=`: a whole number from 1, coerced from the URL's text; anything else is page 1.

### `(PAGE_SIZES, or the one size of a card grid); optional`

`?pageSize=`: one of the sizes on offer, or undefined, so the route can fall back to the size the user saved for this table.

### `A page size the server accepts`

The function's side: a page size is required there, and must be one on offer, so a caller can't ask for a million rows.

### `or any enum param`

A sort, or any filter with fixed values: one of `values`, else `fallback`. A sort is a field name, `-field` for descending.

### `submitted-but-empty form field`

A form submits an unfilled field as `?priceMin=`: empty means "not set".

### `A multi-value param`

`?tags=a&tags=b`: always an array, without duplicates, at most `max`.

### `export const arrayParam = <T`

The item's schema checks each value.

### `const raw = value === undefined`

Nothing, one value or already an array: an array.

### `// Scalars only:`

A crafted URL can carry an object whose `String()` throws, which `.catch` would not catch here: only strings, numbers, booleans and null are kept, as text.

### `const valid = scalars.filter(`

Invalid items are dropped, the rest kept, de-duplicated and cut to `max`.

### `// Optional in links`

Absent, or broken beyond use: an empty array.

### `An optional number (`

`?priceMin=100`: a finite number within the bounds; empty or anything else, "not set".

### `const DATE_ONLY`

`YYYY-MM-DD`.

### `An optional calendar date`

`?from=2026-09-01`, as a date input submits it. `isIsoDate` refuses a day that doesn't exist, which `Date.parse` would roll into the next month and Postgres would refuse.

### `An optional yes/no filter`

`?hasImage=true` or `false`, as text or already a boolean; anything else is "any".

### `with a Zod schema: the parsed params`

For a route's path params: `false` makes the route not match, and the request gets the localized 404.

### `export function parseParams<`

The schema and the raw params, all strings.

### `const result = schema.safeParse(raw);`

Parsed, or `false`.

## src/lib/list/url.ts
<!-- lines: all -->

### `import { defaultStringifySearch, parseSearchWith }`

The router's own serializer and its parser factory.

### `Router search serialization`

The router's defaults with one change: a list of plain values is written as repeated keys, as a form submits it. Repeated keys already parse as an array.

### `export function stringifySearch(`

Given the search, the query string.

### `const arrays: Array<`

Lists of plain values on one side, everything else on the other.

### `for (const [key, value] of Object.entries(search)) {`

A list whose items are all strings, numbers or booleans is written as repeated keys; anything else the router's way.

### `const params = new URLSearchParams(defaultStringifySearch(rest));`

The rest written by the router, then each list's values appended under its key.

### `const query = params.toString();`

With a `?`, or nothing when there is no param.

### `The text of a list's only value.`

One value under a key is parsed as JSON when it is read back; repeated keys are not. So a lone value that would come back as something else is quoted, as the router quotes its plain strings.

### `function alone(value: unknown): string {`

A number or a boolean is its text: that is what a multi-value param keeps anyway.

### `try {`

A string that parses as a string or an object (`"vip"` with its quotes, `[1]`) is quoted; one that doesn't parse, or parses to a number, stays as it is.

### `What can start a JSON value in a URL`

The router's own quick test, so a plain word skips `JSON.parse` and its exception.

### `JSON.parse, except for a number`

`1.50` read as JSON is `1.5`, and a filter's value would change on the way back. A number whose text isn't its own stays a string; the property tests found it.

### `function exactJson(text: string): unknown {`

Not JSON, a different number: both throw, and the parser keeps the raw text.

### `The router's search parser:`

The router's parser, with this JSON.

### `The search patch for a filter form:`

What the filter bar sends the router on submit: every named control a key, repeated names a list, empty values removed, the same as the browser would submit without JavaScript.

### `export function formSearchPatch(`

The form, and names to leave out.

### `const names = new Set<string>();`

Every named control's name, once.

### `const data = new FormData(form);`

The form's values, as the browser would send them.

### `for (const name of names) {`

Each name's non-empty values.

### `// Checkboxes, or several controls`

A list when the name belongs to several controls or to a checkbox, even with one value ticked; otherwise the one value, or undefined, which removes the key.

## src/lib/list/paging.ts
<!-- lines: all -->

### `import { z } from "zod";`

Zod, for the bulk input; the preferences' type, for the saved page size.

### `What a list server function answers`

The answer's types and the maths; the params that ask for a page are in `params.ts`.

### `One page of results.`

The rows, the total, the page returned and the number of pages. `page` can differ from the one asked for: it is clamped.

### `One page of a feed`

A feed's page: the rows and where the next one starts, `null` after the last. No total: counting a long history is what the cursor contract avoids.

### `"-price" ->`

A sort value split into its field and direction.

### `Page maths for any list:`

The number of pages (at least one, for an empty list), the page clamped into range (after the last row of the last page was deleted), and the offset to read from.

### `Paginates an in-memory array`

The same maths over a list already in memory.

### `Input of bulk actions`

Delete selected, publish selected: one to `max` ids, strict.

### `Rows per page when neither`

The default page size.

### `A table's list input from its URL search:`

The URL's page size, else the size the user picked for this table, else the default. The loader and the component both call it, so the server's page and the browser's are the same.

### `The search with its page size resolved:`

The same, from a saved size already read.

## src/hooks/use-list-query.ts
<!-- lines: all -->

### `import { keepPreviousData`

TanStack Query's `useQuery` and its placeholder helper; the router's state.

### `Reads a list loaded with`

While a new search loads, the old rows stay, marked busy, so the page never blanks; `data` is undefined only if nothing was ever loaded.

### `starts as soon as the router starts`

Busy from the moment the navigation starts: a guard may take a round trip before the query runs, and the user should see at once that the filter was taken.

### `export function useListQuery<`

Any query's options.

### `// useQuery: the loader loaded`

The comment the standard asks of a `useQuery` without `enabled`: the first page came from the loader; a new search keeps the old rows, which a suspense read would replace with the pending page.

### `const navigating = useRouterState(`

Whether the router is between pages.

### `return { data: query.data`

The rows, busy while they are the old ones or the router is moving, and the error.

## src/hooks/use-list-page.ts
<!-- lines: all -->

### `import type { QueryKey, UseQueryOptions }`

The query types, navigation, the pagination's and links' types, the page maths, the page sizes, the preferences store and `useListQuery`.

### `The page-level wiring every server-paginated table`

The page size, the read and the pagination with a remembered rows-per-page picker: what every table page would otherwise repeat.

### `// route`

The loader's half: `tableListInput` with the saved preferences, `loadList` with the cause.

### `// component`

The component's half: one call, then the table and the pagination, or the skeleton while there is no page yet.

### `A list page's state over the list contract`

The search's type, the page's type, the query key's type.

### /^\s*tableId,$/

The three options.

### `The table's preferences key`

Its saved page size is stored under this id.

### `The route's list search params`

The search, without params only the page's UI reads (a dialog's `edit`), which would change the query's key.

### `The feature's list query options`

Given the input, the query's options.

### `const navigate = useNavigate();`

To change the page size in the URL, and the store to remember it.

### `const input = withPageSize(`

The URL's page size, else the saved one read from the store, else the default: the same answer as the loader's.

### `const { data: page, busy, error }`

The list; with an error and nothing to show, the route's error boundary draws the error page.

### `const pagination: PaginationProps | null = page`

Pagination's props once there is a page: the page, the count, the total.

### `pageSize: {`

The rows-per-page picker: the size, the sizes on offer.

### `onChange: (size) => {`

A new size is saved for this table and put in the URL, back on the first page.

### `return { input, page, busy, pagination };`

What the page draws with.
