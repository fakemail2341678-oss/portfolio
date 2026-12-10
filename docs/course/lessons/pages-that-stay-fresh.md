# Pages that stay fresh

A page someone else changes while it is open goes stale: a board shows a card in its old column, a total misses an expense. The core's answer needs no socket: the server keeps a counter, a `rev`, that every change bumps in its transaction; the open page asks for it now and then and reads everything again when it moved. A product can add a push on top, "something changed", sent once the change has committed. This lesson reads the core's part of both, then a product that uses them.

## A counter the page polls

The page's side is a hook of the core ("Pacing" showed it whole, `src/hooks/use-rev-refresh.ts`): it takes the rev the page's data was read at and the rev the poll last answered, and when the answer is the higher one it refreshes, paced so that a burst refreshes twice, not once per cause. Revs only go up, so an old answer asks for nothing.

The server's side is one column and one update in every write's transaction. Because the bump is in the transaction, a page can't see the new rev before the change it counts is there to read.

## Work for after the answer

A push must wait until the change has committed: a page told "changed" before the commit would read the old rows and settle on them. The request's scope keeps work for that moment:

<!-- code: src/server/http/request-scope.ts#after -->

The scope runs each key's `run` once the handler has answered ("One request, one id" reads `runInRequestScope`). A handler that throws runs nothing: its transaction rolled back, and there is nothing to tell.

```quiz after-once
A request bumps three projects' revs, each through `afterRequest("live", () => new Set(), publish)?.add(id)`. How many times does `publish` run, and with what?
- [ ] Three times, once per call, each with one id
- [x] Once, after the answer, with one set holding the three ids
- [ ] Never: `afterRequest` returns undefined inside a request

The first call for the key keeps `init()`'s value and `run`; the next calls get the same set back and add to it. After the handler answered, `run` gets the set once.
```

```quiz after-not-in-tests
A unit test calls a service that bumps a rev, outside any request scope. What does `afterRequest` do?
- [ ] It runs the work at once, since there is no request to wait for
- [x] Nothing: it returns undefined, and the `?.add` skips the add
- [ ] It throws: work after the answer needs a request

Outside a request (a test, a script, a job), nothing would run the work, so nothing is kept. The caller writes `?.add(…)` for that case.
```

<!-- taskline:start -->
## Taskline: the rev in every write

Every change to a project or its tasks bumps the project's rev in the change's transaction:

<!-- code: src/server/taskline/rev.ts#bump -->

The rev is bookkeeping, not an edit of the project, so the project's `updated_at` keeps its value (Drizzle's `$onUpdate` would move it otherwise). The bump also notes the project for the push below.

## Taskline: a push once the change has committed

With `TASKLINE_REALTIME_KEY` set (an Ably key, decision 0383), the bump also notes the project, and once the request has answered, one message goes to the project's channel:

<!-- code: src/server/taskline/live.ts -->

```quiz subscribe-only
Click the line that keeps a browser from publishing to a project's channel.
<!-- code: src/server/taskline/live.ts -->
answer: `const token = mintAblyToken(key, { capability: { [channel]: ["subscribe"] }, ttlS: LIVE_TOKEN_TTL_S }, now);`

The browser's token is minted by the server with one capability: subscribe, on this project's channel, for an hour. The key that may publish never leaves the server.
```

The message carries nothing but `changed`. The page asks the server for the rev, and the server checks the caller may still see the project, as for any read: a message can't show anyone a row.

## Taskline: the page's side

<!-- code: src/features/taskline/hooks/use-project-freshness.ts#rev -->

While the channel is connected the poll slows to a minute, in case a message went missing; without it, it polls every 10 seconds while the tab is visible, and on focus. The channel itself opens once the page is idle, from a module loaded only on project pages.

```quiz rev-not-refetched
When the rev moved, the hook invalidates every query under the project's key except one. Which, and why?
- [x] The rev's own query: it was just read, and reading it again would only repeat the question
- [ ] The board's: its collection follows its query by itself
- [ ] The task page's: it has its own freshness

The `predicate` leaves out the query whose key ends in `"rev"`. Everything else of the project is read again.
```
<!-- taskline:end -->

<!-- kharcha:start -->
## Kharcha: a rev per person, not per project

A Kharcha page shows one person's money across groups and friends, so the counter is the person's: `kh_profile.rev` goes up for everyone a change touches, in the change's transaction:

<!-- code: src/server/kharcha/rev.ts#bump -->

The shell asks for the caller's rev every 15 seconds while the page is visible, and on focus, and a moved rev reads every query under the caller's key again (the core's `useRevRefresh`, decision 0313). The same answer carries the bell's unread count. No socket (decision 0209): a person's balances change far less often than a board's cards.

```quiz rev-lock-order
Why does `bumpRevs` lock the profiles in `userId` order before updating them?
- [ ] So the update reads the rows in a stable order for the page
- [x] So two changes that touch the same people lock them in the same order, and can't each wait for the other
- [ ] To skip people without an account

Two transactions that lock A then B, and B then A, can deadlock. Locked in one order, the second simply waits for the first. People without an account have no profile row, so they are skipped by the `where` alone.
```
<!-- kharcha:end -->

## Checked by tests

`tests/server/request-scope.test.ts` checks that `afterRequest` keeps one value per key and runs its work once, after the answer; that it runs nothing when the handler throws, and nothing outside a request; and that work which throws is logged while the request still answers. `tests/components/layout/use-rev-refresh.test.tsx` checks the hook's rules on revs.
