# Tables, filters and pagination

The shared list UI: `DataTable`, `FilterBar` with filter controls and chips, and `Pagination`. Feature code supplies only columns, filters and actions. Examples: `/dev/examples/data-table`, `/dev/examples/filters`; the full admin version is `CrudListPage` in `src/features/test-crud/components/test-crud-list.tsx` ([crud.md](crud.md)). The URL contract behind them is in [search-filters-masking.md](search-filters-masking.md).

## DataTable

```tsx
const columns = (): DataTableColumn<Thing>[] => [            // built at render time (locale)
	{ id: "title", header: m.things_title, sort: "title", cell: (row) => row.title, csv: (row) => row.title },
	{ id: "updated", header: m.things_updated, sort: "updated", hideable: true, cell: (row) => formatDate(row.updatedAt) },
];

<DataTable
	tableId="things"                       // key for saved preferences (hidden columns, page size)
	rows={page.items}
	columns={columns()}
	getRowId={(row) => row.id}
	getRowLabel={(row) => row.title}       // "Select …", "Actions for …"
	sort={search.sort}                     // sort headers are links: ?sort=title / -title, page reset
	busy={busy}                            // dims the rows while a new page loads
	toolbar={<FilterBar values={search} preserve={["sort", "pageSize"]}>{/* controls */}</FilterBar>}
	activeFilters={<ThingActiveFilters search={search} />}
	exportName="things"                    // "Export CSV": the rows on screen, columns with `csv`
	savedViews                             // "Views": named search strings, kept in this browser
	bulkActions={({ ids, clear }) => <Button onClick={() => remove(ids, clear)}>{m.delete()}</Button>}
	rowActions={(row) => [                 // data, not elements: the "…" menu and right-click
		{ id: "edit", label: m.edit(), permission: "things:update", render: (label) => <Link to="/admin/things/$id" params={{ id: row.id }}>{label}</Link> },
		{ id: "delete", label: m.delete(), permission: "things:delete", destructive: true, separated: true, onSelect: () => void askDelete(row) },
	]}
	empty={<EmptyState variant={filtered ? "no-matches" : "empty"} description={…} primaryAction={filtered ? <ClearFiltersButton clearAll={CLEAR} /> : <NewThingButton />} />}
/>
<Pagination {...pagination} />   // from useListPage: summary, rows-per-page picker (saved per table), prev/next
```

`page`, `busy` and `pagination` come from `useListPage({ tableId: "things", search, query: thingListQueryOptions })`; the loader uses `tableListInput` so both agree on the page size ([search-filters-masking.md](search-filters-masking.md)).

- **On TanStack Table v9** in manual mode (0169): it holds column visibility (the preferences cookie), selection and pinning. Sorting and paging stay URL links, so the whole table is in the HTML and works without JavaScript.
- **Toolbar:** `toolbar` (the FilterBar) on the left; on the right a button group with saved views (a view is its filters: the browser's own leave out the page, 0357), CSV export and the View menu, each only when it applies. `activeFilters` (the chips) go under it. The toolbar stays when the list is empty, so filters can be cleared.
- **Row actions** are `RowAction` objects: `onSelect`, or `render` for a link (it gets the label). An action with `permission` is left out for users without it, `hidden` leaves it out for one row, and the actions column disappears when no row has any. Right-clicking a row opens the same menu (non-modal, like the "…" menu).
- **Selection** is local to the page; the bulk bar appears when rows are selected.
- **Long pages** (more than 15 rows) scroll inside a focusable frame under a sticky header. On phones the first column (and the checkboxes) stay pinned while the table scrolls sideways.
- **Not virtualized** (0307): a page is at most 100 rows (`PAGE_SIZES`), which the browser draws at once, and every row must be in the HTML for a page without JavaScript. A list that grows as you read is a feed (below).
- **Wide tables of plain text** (no link or button in the rows, e.g. a column per survey question): pass `scrollRegion` so the frame is a labelled tab stop and keyboard users can scroll it sideways (axe: scrollable-region-focusable).
- **Grouped rows:** `groupOf(row) => { id, label }` draws a heading row (`<th scope="rowgroup">`) before each run of rows of one group, each run its own `<tbody>`. The server sorts by the group first, so a page's rows of one group are together (Taskline's list, `?group=status|assignee`, 0211).
- **The View menu** (0310): a list's table (one with a `toolbar` or a hideable column) has it, with the rows' **density** (comfortable or compact) and the **columns**. Both are kept per table in the preferences cookie, so the server renders them; a table with no density of its own follows the site's preset. Cells use `--row-padding`, which the frame's `data-table-density` sets. A small table inside a page has no View menu and follows the preset.
- **Keyboard** (0310): from a control in a row (its checkbox, its link), Up and Down move to the same control in the row below or above, Home and End to the first and last row; rows with no control are passed over. A menu button keeps its own keys (Down opens a row's "…" menu), and so do fields. The focused row is highlighted. It is the rows' own model, not a shortcut (`// keys:`); the global keys are Task 107b's.
- **Destructive actions** confirm with `useConfirm()` (`components/dialogs/confirm.tsx`; focus starts on Cancel).
- **Column resizing and row expansion** aren't built in: see [recipes.md](recipes.md), "Resizable columns and expandable rows".
- **Writes:** plain mutations followed by invalidating the list queries, or a TanStack DB collection for instant feedback with rollback ([state.md](state.md)).
- **Columns in a feature file:** `features/<name>/columns.tsx`, a constant (a factory only when they depend on something, like the users list's signed-in user). The name column is a `RecordLink` (a link for users who may open it). Don't build cells inline in the route.
- **A whole admin list** is `CrudListPage` ([crud.md](crud.md)): header, `FilterBar` and chips, the table, pagination, the empty states and confirmed deletes. Its chips come from chip specs (`defineFilters`, `src/lib/crud/filters.ts`): `textChip`, `choiceChip`, `eachChip`, `rangeChip`, `flagChip`.
- **Loading:** `DataTableSkeleton` for the pending component, `busy` for a new search. The skeleton is the same table (0310): the header's height, the cells' padding and a row's control height, in the table's density when it gets the `tableId` (`CrudListPage` and `CrudListPending` pass it). The story `Data/DataTable/SkeletonMatchesRows` measures that its rows are as tall as the real ones in both densities.

## Filters

```tsx
<FilterBar values={search} preserve={["sort", "pageSize"]}>
	<SearchFilter label={m.things_search()} value={search.q} />
	<SelectFilter name="status" label={m.things_status()} value={search.status} options={statusOptions} />
	<MultiSelectFilter name="tags" label={m.things_tags()} value={search.tags} options={tagOptions} />
	<NumberRangeFilter label={m.things_price()} names={["priceMin", "priceMax"]} value={[search.priceMin, search.priceMax]} />
	<DateRangeFilter label={m.things_published()} names={["from", "to"]} value={[search.from, search.to]} />
	<BooleanFilter name="hasImage" label={m.things_image()} value={search.hasImage} />
</FilterBar>
<ActiveFilters {...thingFilters.applied(search)} />   // defineFilters([textChip("q", …), choiceChip("status", …), …])
```

- **`FilterBar` is a GET form of native controls:** without JavaScript it submits to the URL. With JavaScript it updates the URL as you type (debounced) or change a control, resets the page, and keeps the params in `preserve`.
- **Chips:** one per applied filter, each with the search change that removes it, from chip specs next to the controls (`features/<name>/filters.tsx`, `defineFilters`): `textChip`, `choiceChip` (none while "all"), `eachChip` (one per value), `rangeChip` (either end), `flagChip` (yes/no).
- **Every filter value** is a search param parsed by the route's schema; invalid values are corrected, never errors.
- **Many filters:** keep the two or three used most in the bar and wrap the rest in `<MoreFilters active={n}>` (in `filter-bar.tsx`), inside the `FilterBar`: a `<details>`, so it works without JavaScript and its controls still submit; it opens by itself while `n` (how many of them are applied) is above zero, and its summary says how many. Taskline's project filters use it (0326).

## Feeds

A feed (the cursor contract, [search-filters-masking.md](search-filters-masking.md), "A feed") renders with `<FeedList>` (`src/components/data-display/feed-list.tsx`):

```tsx
const { items, busy, error, more } = useFeed(eventFeedQueryOptions(search));
<FeedList
	items={items}
	getKey={(event) => event.id}
	renderItem={(event) => <EventRow event={event} />}   // one row; its height is measured
	estimateSize={49}                                     // a row's usual height in px: measure it, a wrong one moves "More"
	label={m.events_label()}                              // the list's accessible name
	more={more}                                           // "More": a link to ?after=, a click adds the page below
	busy={busy}
	startedAfter={search.after !== undefined}             // offers "Back to the newest"
/>
```

- **Virtualized against the window** (TanStack Virtual, `useWindowVirtualizer`): only the rows near the screen are in the document, between two spacers, so the rows sit in the page's flow and a page read 200 rows deep holds about 30 (a flow in `e2e/flows/frontend.spec.ts`).
- **Server-rendered:** the server and the hydrating render draw every row read so far (the first page, `initialRect` as tall as all of them, from the top), so the HTML holds them all and hydration changes nothing; after it the window's real size takes over.
- **No endless scrolling:** "More" is a button-styled link that keeps the focus, so the page's end (the footer) stays reachable and a keyboard user decides when to load.
- Each row carries `aria-posinset` and `aria-setsize` (the rows read), so a screen reader says where it is.

## Pagination

`Pagination` builds page links from the URL, so it works without JavaScript: First, Previous, "Page x of y", Next, Last. First and Last show from three pages on and from the `sm` width (0310); `rel` is on Previous and Next only. Disabled steps are plain text. `hideWhenSingle` hides it for one page, and `pageSize` adds a rows-per-page picker saved in the table's preferences. The server clamps the page to the last one.

## Public lists

Use the same pieces with `PageHeader size="display"`, a card grid and `Pagination layout="center"`, plus `listSeo()` in `head` ([seo.md](seo.md)). `/dev/test-crud` and `/dev/stack` are the examples (dev-only, so their heads are private; a public list uses `listSeo()` and goes in the sitemap).

## Pitfalls already solved

- **TanStack Virtual under the React Compiler:** the virtualizer is one object for the component's life, so the compiler keeps the first `getVirtualItems()` and the rows never move on scroll (TanStack Virtual #736). `FeedList` opts out with `"use no memo"`; a new virtualized component does the same.
- **`useFlushSync: false`:** React 19 warns (a console error, which the browser review fails) when the virtualizer flushes inside a lifecycle method.
- **The window's scroll before hydration:** a reload can restore the scroll before React hydrates; `initialOffset` is 0 until then, so the first render matches the server's HTML.
- **Checkboxes in a table's own scroll box widen the page until hydration:** Radix's checkbox server-renders a hidden, absolutely positioned input beside each box (it can't know there's no `<form>` yet). Give the scroll box `relative` so they scroll with the table (the permission matrix, 0366).
- **A long hand-written `<table>` shifts while it streams in:** with the automatic layout, a row that arrives later with a longer word widens a column and rewraps every row above (CLS on a slow runner). Use `table-fixed` with widths on the header's cells (0366).
