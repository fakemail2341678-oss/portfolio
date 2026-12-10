# The browser review of every page

A flow follows one path through a few pages. The browser review visits every page instead, in English and Nepali, light and dark, at 390, 768 and 1280 pixels, and holds each load to the same rules: the right status, nothing asked of the server after the first paint, the page's queries within budget, no sideways scroll, no layout shift, no axe violation, a skip link first, and no console error. This lesson reads the loop and the checks.

## Every page, twelve ways

The pages are a list in `e2e/support/pages.ts`: each route with who visits it, how a `$param` route gets an address, and the status it should answer. `tests/unit/pages-review.test.ts` compares the list with the route tree, so a new route is either reviewed or excluded with a reason.

<!-- code: e2e/review.spec.ts -->

## One load, checked

<!-- code: e2e/support/review.ts#review -->

```quiz first-load
A new page's component reads its data with `useQuery` in an effect instead of the loader. Which check fails?
- [ ] axe: the page has no data
- [x] "server functions called by the first load": the page calls a server function between the navigation and idle, which a page the server rendered with its data never does
- [ ] The layout shift, and nothing else

MUST 1: the loader awaits `ensureQuery`, the component reads with `useSuspenseQuery`. The layout shift may well fail too, as the data arrives after the first paint.
```

```quiz skip-link
Click the line that fails a page whose first Tab stop isn't a link to its `<main>`.
<!-- code: e2e/support/review.ts#review -->
answer: `expect.soft(skipLink,`

The skip link is the shells' (`SkipLink`, `src/components/layout/skip-link.tsx`); a layout of its own brings one, and its `<main>` spreads `MAIN_CONTENT` for the id the link points at.
```

## Writing one

- **A new page is a row in `REVIEWED_PAGES`,** with `as` for its visitor and `params` for a `$param` route; a route that isn't a page (a download, a redirect) goes in `NOT_REVIEWED` with the reason.
- **A page that must call the server on its first load** says why in `FIRST_LOAD_ASKS`; one that needs more queries than 15 gets its budget and reason in `QUERY_BUDGETS`. Both are rare: fix the page first.
- **A failure is a bug of the page,** never of the review: the overflow names the element, the shift its nodes, axe its rule.
- **Run one page:** `pnpm test:e2e --project=review --grep "/admin/test-crud"` (from PowerShell; Git Bash turns a `/path` argument into a Windows path).
- **CI splits it** into shards; locally the review of every page takes the longest of the e2e suite.
