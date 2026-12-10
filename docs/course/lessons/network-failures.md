# When the network fails

The flows run on a network that never fails. `pnpm test:network` breaks it on purpose: a write the server answers 503, a write whose answer is lost on the way back, a first paint on slow 3G, and each outside service down, slow or cut off. This lesson reads the project, the writes' tests on Test CRUD and the harness's faults.

## The project

<!-- code: playwright.config.ts#network -->

<!-- code: scripts/test-network.ts -->

## A write that fails

Playwright's `page.route` sits between the page and the server: a test can answer a request itself, let it through, or cut it.

<!-- code: e2e/network/writes.spec.ts#helpers -->

<!-- code: e2e/network/writes.spec.ts#down -->

A second test does the same and then presses Retry with the server back: the write lands, the message shows, and the row reads Published after a reload.

## A write whose answer is lost

<!-- code: e2e/network/writes.spec.ts#lost -->

```quiz lost-answer
Click the line that lets the first write reach the server before its answer is cut.
<!-- code: e2e/network/writes.spec.ts#lost -->
answer: `await route.fetch();`

`route.fetch()` sends the request on and waits for the answer; `route.abort` then cuts the connection, so the page never hears it. The row exists, and the page doesn't know.
```

```quiz one-row
Why does the second send of the lost create make no second row?
- [ ] The browser cancels the first request
- [x] The create carries the id the client made (`newId()`), and the repository's `insertOnce` does nothing for an id it already has
- [ ] The server rate-limits the second request

MUST 5: an optimistic write must be safe to repeat, because a lost answer is repeated.
```

## An outside service that fails

The app reaches every outside service through the harness, so a test fails one there and the app's own code meets it: `createOutbound`'s timeout and retries, then the page's error state.

<!-- code: e2e/harness/faults.ts#serve -->

## Writing one

- **A write's failure** is a `page.route` on `**/_serverFn/**` in the test: answer it (`route.fulfill`), cut it (`route.abort`) or let it through first (`route.fetch()`). Allow the status or network line it makes the browser log.
- **A service's failure** is `harness.fault(service, mode)` then `harness.clearFaults()`; a new service needs its harness paths in `FAULT_SERVICES`.
- **Check what the user sees:** the mark's state, the error page's words, a Retry that works. Then reload and check what the server has.
- **Run them:** `pnpm test:network` (one worker). A file in `e2e/network/` only runs there.
