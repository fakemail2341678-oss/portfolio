# Search params, filters and route masking

How list pages keep their state in the URL, how to add filters, and how to open
a record in a dialog without leaving the list. Reference implementation:
`src/routes/_admin/admin/test-crud/index.tsx` (all filter types plus the edit
dialog) and `src/routes/dev/test-crud/index.tsx` (search plus quick view).
Decisions 0084 and 0088–0093 explain the choices.

## The URL is the state

A filter URL looks the same whether JavaScript built it or a plain form submitted it:

```
/admin/test-crud?status=draft&tags=food&tags=nepal&priceMin=100&from=2026-01-01&hasImage=true&sort=title
```

| Param kind | Helper | URL | Parsed |
| --- | --- | --- | --- |
| free text | `searchParam()` (list/params.ts) | `q=momo` | `"momo"` (default `""`); `q=2026` from a form without JavaScript stays `"2026"` (0357) |
| one of a list | `enumParam(values, fallback)` | `status=draft` | `"draft"` |
| page / page size | `pageParam()`, `pageSizeParam(sizes?)` | `page=2` | `2` |
| a feed's cursor | `cursorParam()` | `after=WyIy…` | the opaque cursor, or `undefined` (the first page) |
| several values | `arrayParam(itemSchema, { max })` | `tags=a&tags=b` | `["a", "b"]` (default `[]`) |
| number (range ends) | `numberParam({ min, max })` | `priceMin=100` | `100` or `undefined` |
| calendar date | `dateParam()` | `from=2026-01-01` | `"2026-01-01"` or `undefined` (a day that doesn't exist, `2026-02-31`, too) |
| yes / no / any | `booleanParam()` | `hasImage=true` | `true`, `false` or `undefined` |

Every helper is forgiving: an empty form field means "not set", and a bad value
is dropped (`.catch`) rather than failing the page. Arrays are written as repeated
keys by the router's `stringifySearch` (`src/lib/list/url.ts`, wired in
`src/router.tsx`). Its `parseSearch` reads JSON values as TanStack Router does, except a
number that doesn't give back its own text: `?tags=1.50` stays `"1.50"`, not `1.5`
(a single value of a multi-value filter is read alone; found by a property test, 0351).

## Adding a filtered list

1. **URL contract** (`features/<name>/search.ts`, [crud.md](crud.md)):

   ```ts
   export const projectList = listSchema({
   	sorts: ["-updated", "updated", "title", "-title"],   // the first is the default
   	filters: {
   		status: enumParam(STATUS_FILTERS, "all"),
   		tags: arrayParam(z.string().max(32), { max: 10 }),
   		budgetMin: numberParam(), budgetMax: numberParam(),
   		from: dateParam(), to: dateParam(),
   	},
   });
   // projectList.search: validateSearch (adds q, sort, page, pageSize); .input: the server input (strict,
   // page size resolved); .defaults: kept out of links; .filterKeys: what "Clear all" resets
   ```

   A card grid with one page size passes `pageSizes: [12]`: the URL then accepts only that size, and its query sends it (`{ ...search, pageSize: 12 }`), as Test CRUD's public list does.

2. **Repository:** turn each param into SQL with the helpers in `src/server/db/list.ts`:

   ```ts
   const where = allOf(
   	input.status === "all" ? undefined : eq(projects.status, input.status),
   	textSearch(input.q, [projects.title]),
   	overlapsAny(projects.tags, input.tags),          // any of (&&); add a GIN index
   	numberRange(projects.budget, input.budgetMin, input.budgetMax),
   	dateRange(projects.startedAt, input.from, input.to), // Nepal calendar days
   );
   ```

   `textSearch(q, columns)` needs every word of `q` (split at spaces, at most 8) in one of the columns: contained, in any case, or, for a word of four letters or more and nothing but letters, spelled closely (pg_trgm's strict word similarity, 0377: "Kathmndu" finds Kathmandu, a typo counts in words of about six letters and up). A word with a digit or a sign (`item-3`, `WEB-12`, an address) is an id, found only as written (0385). A list whose table grows gives each column it searches a GIN trigram index, `trigramIndex(name, column)` in the schema (`src/server/db/schema/columns.ts`): with one column left out, the search reads the whole table and measures every row for similarity. A search across two tables (a row's user) is a `union` of each table's half, as Chaal's blocks do (`src/server/chaal/admin/blocks.ts`).

   Test every filter on PGlite, as in `tests/server/test-crud-repository.test.ts` ("listTestCrud filters").

3. **Route:**

   ```ts
   ...listSearch(projectRouteSearch, projectList.defaults),     // validateSearch, and defaults never appear in URLs
   loaderDeps: ({ search: { edit: _edit, ...list } }) => list,    // dialog params don't reload the list
   loader: (route) => listLoader(route, { tableId: PROJECTS_TABLE_ID, query: projectListQueryOptions }),
   ```

   `listLoader` (`src/lib/crud/route.ts`) is `loadList` over `tableListInput`: awaited when entering, prefetched when the search changes on the page.

   In the component, `useListPage` (`src/hooks/use-list-page.ts`) does the rest: it resolves the page size the same way as the loader (URL, then the user's saved choice for this table, then 20), reads the list, and returns the props for `<Pagination>`:

   ```tsx
   const { edit, ...listSearch } = getRouteApi("/_admin/admin/projects/").useSearch();   // UI-only params stay out of the list input
   const { input, page, busy, pagination } = useListPage({ tableId: PROJECTS_TABLE_ID, search: listSearch, query: projectListQueryOptions });
   …
   {page && pagination ? (
   	<>
   		<DataTable tableId={PROJECTS_TABLE_ID} rows={page.items} busy={busy} … />
   		<Pagination {...pagination} />
   	</>
   ) : <DataTableSkeleton columns={projectColumns.length} rows={8} />}
   ```

   An admin list renders all of that with `CrudListPage` (crud.md). Lists without a table (public card grids) read with `useListQuery(options)` directly and pass `busy` as `aria-busy`.

4. **Filters UI:** put the controls in `<FilterBar values={search} preserve={["sort", "pageSize"]}>` (see `features/test-crud/filters.tsx`). The chips come from chip specs: `defineFilters<ProjectSearch>([textChip("q", m.crud_search), choiceChip("status", …), eachChip("tags", …), rangeChip(["budgetMin", "budgetMax"], …), rangeChip(["from", "to"], …, dayValue)])`; `applied(search)` gives `<ActiveFilters>` and the empty state's `<ClearFiltersButton>` their chips and "Clear all". Labels are messages, called at render time.

**What you get without extra work:**
- server rendering;
- shareable URLs;
- Back/Forward through filter states (a chosen filter is a history entry);
- debounced typing that keeps focus (TanStack Pacer's `useDebouncer` in `FilterBar`: each pause replaces the history entry, so Back leaves the list instead of stepping through what was typed);
- no pending screen while results load (the old rows dim);
- a working form and chips without JavaScript.

## A feed: the cursor contract

A list read newest first a page at a time, with no page numbers and no total (an activity log, an inbox, a long history), takes the cursor contract instead (decision 0307). The live example is `/dev/examples/feed` (`src/routes/dev/examples/feed.tsx`).

Taskline's inbox is a feed (`inboxFeed`, decision 0323). <!-- @taskline -->

1. **URL contract** (`search.ts`): `feedSchema({ filters, limit })` gives `.search` (`q`, the filters and `after`, the cursor where the page starts), `.input` (the same, strict), `.defaults`, `.filterKeys` and `.limit` (rows a page).
2. **Repository:** `cursorPaginate` (`src/server/db/list.ts`) reads `limit + 1` rows after the cursor, ordered by `cursorOrder(column, id, "desc")`, and answers a `CursorPage` (`{ items, nextCursor }`). A page costs the same however deep it is; add an index on `(column, id)`. A cursor the server did not make is the first page.
3. **Query and route:** `feedQueryOptions({ queryKey, search, read })` (`src/lib/list/feed.ts`) in `queries.ts` (the key is the whole search, `after` included); the loader returns `loadFeed(queryClient, options, cause)` (loadList's rules: awaited on entering, only started when the search changes on the page), importing `queries.ts` and `src/lib/list/feed.ts` with `await import` (route options are in every page's JavaScript, 0151).
4. **Component:** `useFeed(options)` gives `items` (every page read), `busy` and `more`; `<FeedList items getKey renderItem estimateSize label more busy startedAfter />` draws them (tables-filters.md, "Feeds").

**What you get:** the first page in the server's HTML; "More" as a link to `?after=<cursor>`, so it pages on without JavaScript (with "Back to the newest"); with JavaScript the next page is added below and the URL keeps only the filters; filters in `<FilterBar>` start the feed again.

**Which contract:** page numbers and a total (admin tables, public lists that search engines page through) are the list contract; a feed is the cursor contract. A `list…` server function takes one of their inputs (a list inside a parent extends it with the parent's address in its schema: `<x>.input.extend({ … })`, 0323), or says why it needs neither above it (`// list: bounded, …`: a user's sessions, the roles), and `pnpm standard`'s `list-contract` rule checks it.

**Search without JavaScript, everywhere:** every reviewed page's search box is a named field of a GET form, and every `<search>` landmark holds one (`e2e/flows/no-js.spec.ts`, "server HTML").

## Route masking: a record in a dialog over its list

The list's URL gets a param (`?edit=<id>`), while the address bar shows the record's own page (`/admin/test-crud/<id>`).

```tsx
// a link (see features/test-crud/components/masked-link.tsx)
<Link
	from="/admin/test-crud/" to="."
	search={(prev) => ({ ...prev, edit: id })}
	mask={{ to: "/admin/test-crud/$id", params: { id }, unmaskOnReload: true }}
/>

// the list route: `edit` in validateSearch (not in loaderDeps), and
{search.edit ? <EditDialog id={search.edit} /> : null}

// the dialog closes with
const close = useCloseOverlay({ edit: undefined }); // Back when opened from the page beneath, else removes the param (0357)
```

**Rules:**
- **Always `unmaskOnReload: true`.** The server only sees the masked URL, so after a reload the browser must render the same full page, or hydration fails.
- **The masked target must be a real route** that renders the record by itself. Reload, shared links, new tabs and no-JS clicks land there.
- **Load the dialog's data with `useQuery`** and an inline skeleton. Don't make the list's loader wait for it.
- **Saving closes the dialog** (`onSaved={close}`); invalidating the list queries refreshes the rows underneath.

## Path params

Validate them on the route, not in the loader:

```ts
params: { parse: (raw) => parseParams(z.object({ id: z.uuid() }), raw) },
```

`parseParams` returns `false` for invalid input, so the route doesn't match and the localized 404 is served with status 404. Loaders and components receive typed params.

## Tests to copy

- **`tests/unit/search.test.ts`:** params, serialization, form patches, time-zone day ranges.
- **`tests/components/filters/filter-bar.test.tsx`:** URL updates, debounce, chips, Clear all, the no-JS form.
- **`tests/components/navigation/route-masking.test.tsx`:** href, masked address, Back/Forward, reload, 404 for invalid params.
- **`tests/server/test-crud-repository.test.ts`:** each filter against Postgres.
- **`tests/unit/list.test.ts`** ("the cursor contract") and **`tests/server/examples-feed.test.ts`:** a feed's URL, input and keyset paging to the end.

## Live example

- **Search params + filters:** `/dev/examples/filters` (`src/routes/dev/examples/filters.tsx`), with `pnpm dev`.
- **A feed (the cursor contract):** `/dev/examples/feed` (`src/routes/dev/examples/feed.tsx`), with `pnpm dev`.
- **Route masking:** `/dev/examples/masking` (`src/routes/dev/examples/masking/index.tsx`), with `pnpm dev`.

## Pitfalls already solved

Moved here from CLAUDE.md, which keeps only the ones that apply everywhere. Don't reintroduce them.

- **Masked routes need `unmaskOnReload: true`.** Without it a reload keeps the mask from history state, so the client renders something the server didn't (a hydration error).
- **A numeric `?q=` is a number to the router:** TanStack Router JSON-parses search values, so `?q=123` reaches a `z.string()` search schema as `123` and falls back to its default. Links and forms the app builds quote it; hand-written URLs (e2e) should use text.
