# A page of rows

A list server function answers one page: its rows, the total, and which page it is. This lesson reads the type and the page maths in `src/lib/list/paging.ts`, then the two hooks a list page reads it with: `useListQuery`, which keeps the old rows on screen while a new search loads, and `useListPage`, which adds the rows-per-page picker the user's choice is remembered for.

## What a list answers

<!-- code: src/lib/list/paging.ts -->

The server's half of the maths is `listPage` in `src/server/db/crud.ts` ("The repository"): it counts, calls `pageWindow`, and reads that window.

## The old rows stay

<!-- code: src/hooks/use-list-query.ts -->

```quiz keep-rows
Why does `useListQuery` call `useQuery` with `keepPreviousData`, when every other page read is `useSuspenseQuery`?
- [ ] `useSuspenseQuery` can't read a list
- [x] A new search would suspend the page and show the pending page; the old rows, marked busy, keep the table on screen until the new ones arrive
- [ ] The loader doesn't load lists, so the component must fetch them

The loader still loads the first page (`loadList`), so the first paint needs no request. On the next search the key changes; a suspense read would throw to the pending page, while a placeholder keeps the table where it was.
```

## The page's wiring

<!-- code: src/hooks/use-list-page.ts -->

```quiz page-size-first
Click the line that sends the user back to the first page when they pick another number of rows per page.
<!-- code: src/hooks/use-list-page.ts -->
answer: `void navigate(`

`page: undefined` drops the page from the URL: page 4 of 20 rows is not page 4 of 50, so the list starts again at its first page.
```
