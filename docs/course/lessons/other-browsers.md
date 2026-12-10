# The flows in Firefox and WebKit

Everything so far runs in Chrome. `pnpm test:browsers` runs the same flows in Firefox and in WebKit (Safari's engine), unchanged: a feature that works only in Chrome fails there. This lesson reads the two projects, the script that runs them, and the container that holds Linux's browsers on a machine that isn't Linux.

## Two more projects

<!-- code: playwright.config.ts#browsers -->

## The script

<!-- code: scripts/test-browsers.ts -->

## Linux's browsers on any machine

<!-- code: scripts/lib/playwright-server.ts#server -->

```quiz tunnel
Click the line that lets the browsers in the container reach the harness on this machine's `localhost`.
<!-- code: scripts/lib/playwright-server.ts#server -->
answer: `PW_TEST_CONNECT_EXPOSE_NETWORK:`

The tests run on this machine and drive browsers in the container; without the tunnel, `localhost` in the container is the container itself.
```

```quiz same-test
A flow passes in Chrome and fails in WebKit because WebKit logs a line about itself to the console. Where does the fix go?
- [ ] In the flow: skip it in WebKit with `test.skip`
- [x] In the guard's list of what each browser writes about itself (`BROWSER_NOTES` in `fixtures.ts`), with why it isn't a fault, so the test reads the same in every browser
- [ ] Nowhere: WebKit isn't a gate

A message about the app is a bug in every browser. One about the browser itself is allowed for all three, with its reason.
```

## Writing one

- **Nothing to write per browser:** a flow runs in all three. Write it the way the flows are written (by role, waiting for what the user waits for), and it holds in each.
- **A browser's own behaviour** (WebKit aborting what a page still loads when it is left) is handled once, in the guard, not per test.
- **Run one browser:** `pnpm test:browsers --project=flows-webkit` (Docker running, off Linux).
- **Upgrading Playwright** changes the image too: the script stops and says to put the new image's digest and version in `playwright-server.ts`.
