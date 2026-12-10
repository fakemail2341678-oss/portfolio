# Showing a value

A list cell, a detail page's aside and a dashboard all show the same kinds of values: a status, a time, a set of facts, a number with its trend. `src/components/data-display/` has one component for each, so a status looks and reads the same on every page, and a time says "3 minutes ago" in both languages without a hydration error. This lesson reads four of them.

## A status

<!-- code: src/components/data-display/status-badge.tsx -->

Test CRUD declares its map once, in `labels.ts`: `TEST_CRUD_STATUS = defineStatuses<TestCrudStatus>({ draft: { tone: "neutral", label: m.test_crud_status_draft }, … })`. The label is the message function itself, called when the badge renders. The status column is one line: `cell: (row) => <StatusOf status={row.status} map={TEST_CRUD_STATUS} />`. A status the map doesn't have is a type error, not a blank cell.

## A time

<!-- code: src/components/data-display/relative-time.tsx -->

```quiz relative-now
Why does `RelativeTime` take `now` from the loader instead of reading the clock?
- [ ] The browser's clock may be wrong
- [x] The server and the browser's first render must print the same words, or hydration fails
- [ ] Reading the clock in a component is forbidden by the standard

The server renders "3 minutes ago" at one moment and the browser hydrates a little later. If each read its own clock, a page rendered at 10:00:59 and hydrated at 10:01:01 would print different words. Both use the loader's time first; after hydration the shared minute clock takes over.
```

## Facts about one thing

<!-- code: src/components/data-display/description-list.tsx -->

## A number

<!-- code: src/components/data-display/stat-card.tsx -->

The admin dashboard is a `StatGrid` of these. The rest of the folder: `UserAvatar`, `CopyButton` (copies a value, says so, and works with the keyboard), `ScrollRegion` (a focusable box for content that scrolls on its own), `ActivityFeed` and `Timeline`, `Rail` (a row of cards that scrolls sideways with scroll-snap, and works without JavaScript), and `FeedList`, read in "The cursor contract". `/dev/examples/components` shows them all.
