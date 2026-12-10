# The cursor contract

A list with page numbers needs a total, and a total means counting every row. An activity log, an inbox or a long history is read newest first a page at a time, with "More" at the bottom and no count: a feed. The cursor contract (decision 0307) is the feed's version of the list contract, with its state in the URL as well. This lesson reads its four parts: the search, the query and the loader, the hook, and the "More" link.

## The search

<!-- code: src/lib/crud/schema.ts#feed -->

A feature declares its feed once, in `search.ts`: Taskline's inbox is `feedSchema({ filters: { filter: enumParam(["unread", "all"], "unread") }, limit: 30 })`. The route validates with `.search`, the server function with `.input`, and the server reads a page with `cursorPaginate` (`src/server/db/list.ts`), which answers a `CursorPage`: its `items` and a `nextCursor`. <!-- @taskline -->

## The query and the loader

<!-- code: src/lib/list/feed.ts#options -->

<!-- code: src/lib/list/feed.ts#load -->

## The hook

<!-- code: src/hooks/use-feed.ts -->

```quiz feed-new-search
A reader of a feed changes its filter. What is on screen while the new first page loads?
- [ ] The route's pending screen
- [ ] An empty list with a spinner
- [x] The old rows, dimmed and marked busy, with no "More" button

The loader only starts the new read when the search changes on the page (`cause === "stay"`), and `useFeed` keeps the old pages as placeholder data. `busy` dims them, and `more` is null while placeholder rows show, because their cursor belongs to the old search.
```

## "More"

`<FeedList>` (`src/components/data-display/feed-list.tsx`) draws the rows, virtualized against the window, and ends with the button:

<!-- code: src/components/data-display/feed-list.tsx#more -->

Without JavaScript the button is a link to the next page by its cursor; with it, the next page is added below and the focus stays where it was. There is no endless scrolling: the end of the page stays reachable, and so does the footer. `/dev/examples/feed` shows a feed with a filter.
