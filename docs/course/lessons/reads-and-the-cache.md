# Reads: the cache and its defaults

Every page reads its data through TanStack Query: the loader awaits `ensureQuery`, the component reads the same options with `useSuspenseQuery`, and the server's answers travel to the browser inside the HTML. This lesson reads `src/lib/query.ts`, where the cache gets the defaults every read in the repository shares: how long an answer stays fresh, what a poll is, what happens when a read fails, and what coming back to the tab does (decision 0306).

## One client per request

<!-- code: src/lib/query.ts#client -->

The router calls `createQueryClient` (`src/router.tsx`): on the server for every request, so one user's data never reaches another's page, and once per tab in the browser. "A page, from the address to the HTML" followed `ensureQuery` and the dehydration into the HTML; the defaults here decide what the browser does with that data afterwards.

## How long an answer is fresh

<!-- code: src/lib/query.ts#fresh -->

A read of fresh data is answered from the cache. The default, a minute, is what makes hydration free: the browser gets the server's answer with the HTML, it is fresh, and `useSuspenseQuery` asks for nothing. A loader reads with `ensureQuery`, which uses any cached answer, fresh or stale; the component's `useSuspenseQuery` then refreshes a stale one in the background.

## A poll

<!-- code: src/lib/query.ts#poll -->

A poll asks a cheap question on a timer: has anything changed? A product polls a `rev`, a counter its server bumps on every change, and reloads the page's data when it moved ("Pacing", at the end of this module, reads how).

Taskline's unread count is a poll of a minute: `...poll(60_000)` in its `queries.ts`. <!-- @taskline -->

```quiz first-tick
A page's loader reads a poll of 15 seconds with `ensureQuery`, and the browser hydrates the page. When does the browser first ask the server again?
- [ ] At once, on hydration, to start the poll
- [x] After 15 seconds, at the first tick
- [ ] After a minute, when `FRESH.page` runs out

`poll` sets `staleTime` to the interval, so the server's answer is fresh for a whole interval: hydration asks for nothing and the first tick waits. A poll whose first answer went stale at once would ask again the moment the page loaded.
```

## When a read fails

<!-- code: src/lib/query.ts#failures -->

Every failure passes through these two handlers, whoever started the read: a bug is reported, and a refresh that failed behind data already on screen says so once while the page keeps its data. A first load that fails is not handled here: the loader throws, and the route's error page shows (the module "Every kind of server call" read the envelope it gets).

## Coming back to the tab

<!-- code: src/lib/query.ts#focus -->

Query reads a query again when the tab comes back, if it is stale or, for a poll, always. The throttle makes a burst of tab switches one or two reads. It is the same Pacer throttle the module ends with.
