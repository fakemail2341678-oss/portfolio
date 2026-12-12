# Tests in the browser: the harness, flows, the review, pictures, other browsers, the network

Notes for the module "Tests in the browser and beyond", its first six lessons: Playwright's config (`playwright.config.ts`), the harness it starts (`e2e/harness/server.ts`, `e2e/harness/faults.ts`), the suite's `test` and its guard (`e2e/support/fixtures.ts`), a flow (`e2e/flows/test-crud.spec.ts`), the browser review (`e2e/review.spec.ts`, `e2e/support/review.ts`), the visual snapshots (`e2e/visual/visual.spec.ts`, `scripts/test-visual.ts`), Firefox and WebKit (`scripts/test-browsers.ts`, `scripts/lib/playwright-server.ts`) and the network's failures (`scripts/test-network.ts`, `e2e/network/writes.spec.ts`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## playwright.config.ts#suite
<!-- lines: all -->

### `import { defineConfig, devices }`

Playwright's config helper and its table of devices (a viewport, a user agent, a browser for each).

### `import { E2E }`

The harness's settings, shared with the tests: the address of the server under test.

### `import { workersFor }`

How many workers this machine can afford, from its free memory.

### `Chrome, as every project but`

Why the browser is set per project and not once for all of them.

### `const chrome = {`

Playwright's desktop Chrome, but the Chrome installed on the machine (`channel: "chrome"`), not one Playwright downloads.

### `The e2e suite (`

What this config runs: the flows and the browser review, against the production build the harness starts.

### `export default defineConfig({`

The config Playwright reads.

### `testDir: "e2e",`

Every spec under `e2e/`; each project below narrows it.

### `outputDir: "test-results",`

Where a failure's trace and screenshot go.

### `forbidOnly: Boolean(`

On CI, a `test.only` left in a file fails the run instead of quietly skipping the rest.

### `One retry everywhere`

One retry, and why: a rare layout shift under load shouldn't fail a run of hundreds of tests. A test that passes only on its retry is still reported as flaky.

### `retries: 1,`

The number itself.

### `From the machine's free memory`

Why the worker count is measured, not Playwright's default of half the processors: that ran an 11.7 GB laptop out of memory.

### `workers: workersFor("e2e"),`

The count, read when the run starts.

### `A runner that stops answering`

A run that hangs ends by itself instead of leaving its Chromes behind; two hours covers a whole local run.

### `globalTimeout:`

Two hours, in milliseconds.

### `The slowest tests are named`

The ten slowest tests over 20 seconds are listed at the end, so a slow test isn't hidden by its retry.

### `reporter: [`

How results are written: GitHub's annotations on CI, a list locally,

### `["html", { open: "never" }],`

an HTML report always, never opened by itself,

### `The gates runner reads`

and, when `pnpm gates` asks, a JSON file it reads each test's result from.

### `timeout: 60_000,`

A test may take a minute; an `expect` waits up to ten seconds for its condition.

### `use: {`

What every test's browser gets: the server's address, so `page.goto("/login")` works,

### `locale: "en-US",`

an English browser in Kathmandu's time zone, so dates render the same on every machine,

### `trace: "on-first-retry",`

a trace recorded when a test is retried (open it with `pnpm exec playwright show-trace`), and a screenshot when it fails.

### `No setup project`

Why no project signs in first: tests sign in on demand, which also works in UI mode.

### `projects: [`

The projects. A test belongs to the project whose `testMatch` its file matches.

### `Flows run their tests in order`

The flows: one file's tests run one after another, since they share data and rate limits.

### `{ name: "review"`

The browser review: every test on its own, in parallel.

## playwright.config.ts#server
<!-- lines: all -->

### `webServer: {`

What Playwright starts before the first test, and waits for:

### `command: "node e2e/harness/server.ts",`

the harness,

### /^\s*url:/

until its server answers `/health`,

### `Includes the production build.`

for up to five minutes, since that includes a build.

### `reuseExistingServer:`

Locally, a server already on the port is used as it is, so a second run starts at once. On CI never.

### `Build and harness progress stay quiet`

The harness's own lines are dropped; the server's errors are shown.

## e2e/harness/server.ts#start
<!-- lines: all -->

### `const log = (message: string)`

The harness's lines, each marked `[e2e]`.

### `Saved sign-ins belong to the previous`

The fixtures save each user's signed-in cookies per run of the harness; a new harness has a new database, so last run's are deleted.

### `const publicEnv = E2E_PUBLIC_ENV;`

The public settings the bundle is built with (the site's address, no analytics, no ads, the `/dev` pages on).

### `Fails fast, before the build`

A taken port is found before a five-minute build, not after.

### `const assertFree = (`

It tries to listen on the port itself:

### `const probe = createServer();`

a bare TCP server.

### `probe.once("error", () => {`

If listening fails, the port is taken: say so, with the variables that move it, and stop.

### `probe.listen(port, host,`

If it listens, it closes at once and the port is free.

### `await assertFree(E2E.appPort, "app");`

The app's port, then the harness's own, on the address the harness binds.

### `let built: ReturnType`

The build: with `E2E_SKIP_BUILD=1` whatever `.output` holds is taken as it is (the hash is still read, for the controls to report),

### `built = ensureBuild(`

otherwise `ensureBuild` builds, unless the source hasn't changed since the harness's last build.

### `let databaseUrl = process.env.E2E_DATABASE_URL;`

The database. With `E2E_DATABASE_URL` (CI's Postgres),

### `if (!/e2e|test/i.test(name)) {`

its name must say it is a test database, since it is emptied first; anything else stops here.

### `(Postgres)`

Otherwise,

### `const served = await servePglite(`

an in-memory PGlite, served over TCP so the production server connects to it as to Postgres.

### `stopPglite = served.stop;`

Kept, to stop it at the end, and the address the server will use.

### `const database = await prepareDatabase(`

The migrations, an admin, the demo data and the fixtures, as a fresh deploy would have them (a real Postgres is emptied first).

## e2e/harness/server.ts#stop
<!-- lines: all -->

### `let stopping = false;`

The shutdown, once, however many signals ask for it.

### `const shutdown = async`

The server first,

### `setTimeout(() => process.exit(code), 2000)`

with two seconds at most for everything: a harness that lingers keeps the ports, and the next run would meet a dead server.

### `await Promise.allSettled(`

The harness's own server and the database connection, then PGlite, then the exit.

### `app.on("exit",`

The server stopping stops the harness; Ctrl+C or a kill stops the server.

### `If whoever started the harness goes away`

The case a signal misses: on Windows a closed terminal leaves its children running.

### `const parent = process.ppid;`

Every two seconds, the harness asks whether its parent still runs (signal 0 checks without killing).

### `void shutdown(0);`

If it doesn't, the harness shuts down instead of leaving a stale server the next run would reuse.

## e2e/flows/test-crud.spec.ts
<!-- lines: all -->

### `An admin creates, edits, publishes`

What the flow covers: Test CRUD's whole life, as an admin does it, checked on the public site too.

### `import type { Page }`

The page's type, and the suite's own `test` and `expect`: never `@playwright/test`'s directly, or the guard below doesn't watch.

### `test.use(signedIn("admin"));`

Every test in the file starts signed in as the admin.

### `const open = (page: Page, path: string)`

A navigation that waits until the network is quiet; the fixtures then wait for hydration.

### `Opens the row's action menu`

The list filtered to the item, then its row's menu, by the names a screen reader hears: the button "Actions for …" and the menu item.

### `An optimistic save`

How a save is known to be done: the list is shown with the row at once, and the row's write mark leaves once the server has it.

### `test("create, edit, publish and delete an item"`

The test, given the page and the guard.

### `// The deleted item's public page is a 404`

The 404 at the end makes the browser log a line; it is expected here, so the guard lets it pass.

### /^\s*const title = /

Unique titles, so a retry or another run doesn't meet this run's rows.

### `await open(page, "/admin/test-crud/new");`

The form: the title typed in, the slug derived from it,

### `await page.getByRole("button", { name: "Create", exact: true })`

and Create.

### `// A draft isn't public.`

A new item is a draft: its public page is a 404. Asked with `page.request`, so it shares the browser's cookies and the 404 doesn't navigate.

### `await rowAction(page, title, "Edit");`

Edit from the row's menu, the form's heading, the new title, saved.

### `await rowAction(page, edited, "Publish");`

Publish from the menu, its message, and the public page now shows the item.

### `// No confirm: the row leaves at once`

Delete: no dialog, the row leaves at once with an Undo, and the delete is sent when the Undo's time is over; the test waits for that call, then the public page is a 404 again.

## e2e/support/fixtures.ts#guard
<!-- lines: all -->

### `export class PageGuard {`

What a page said that it shouldn't: console errors and warnings, uncaught errors, CSP violations. The messages each browser writes about itself are allowed from the start.

### `Lets the current test log messages`

A test that expects a message (a 404's line, a 503 it causes) allows it by pattern.

### `watch(page: Page) {`

Watches one page.

### `Firefox and WebKit abort what a page still loads`

In those two, a page being left logs what it aborted; only Chrome's messages count while a page is left.

### `page.on("console", (message) => {`

Each error or warning is read (its arguments are read in the page, so the reads are kept to wait for) and kept as a problem,

### `page.on("pageerror", (error) => {`

and each uncaught error.

### `Problems not allowed by the test`

At the end of the test: the reads finished, the page's CSP violations collected (the init script recorded them in the page),

### `return this.problems.filter(`

and every problem no allowed pattern matches.

## e2e/support/fixtures.ts#test
<!-- lines: all -->

### `export const test = base.extend<`

Playwright's `test`, with three fixtures more and two changed.

### `Who the test's browser is signed in as`

`as`, an option a file sets with `test.use`; anonymous when unset.

### `The test's page, and every other page`

`page`: every page of the test's browser has its loads wait for hydration, so a field filled at once isn't lost. A page without JavaScript has nothing to wait for.

### `storageState: async ({ as, storageState }, use) => {`

With `as` set, the browser starts with that user's saved cookies, signed in through the API once per harness run.

### `guard: [`

The guard: it records layout shifts and CSP violations in every page before its scripts run, watches each page,

### `const problems = await guard.unexpected(page);`

and after the test fails it on any problem not allowed. Only a test that otherwise passed: a failing test's own error is the one to read.

### `{ auto: true },`

`auto`: every test gets the guard, asked for or not.

### `// biome-ignore lint/correctness/noEmptyPattern`

The harness's client (emails, rate limits, faults), for a test that asks for it.

### `Test options for a browser signed in`

The way a file says who it runs as.

## e2e/review.spec.ts
<!-- lines: all -->

### `The browser review: every page in`

What it does: every page, in two languages, two themes and three widths, twelve loads a page. A route the list leaves out fails a unit test.

<!-- marquee:start -->
### `import { E2E } from "./harness/config.ts"; // @marquee`

The harness's address, for the cookie Marquee's light pass sets below.
<!-- marquee:end -->

### `import { auditWidths }`

The widths an audit run may put in place of the review's,

### `import { RESOURCE_STATUS, signedIn, test }`

the suite's `test` (with its guard) and its helpers,

### `import { FIRST_LOAD_ASKS,`

the list of pages and what each may do differently: the server functions its first load may call, its query budget, its path in each language,

### `import { resolvePath }`

how a route with a `$param` gets a real address (a seeded slug, an id the harness looks up),

### `import { reviewPage }`

and the checks of one load.

### `const THEMES = ["light", "dark"] as const;`

The two themes,

### `An audit run (AUDIT_WIDTHS`

a phone, a tablet and a laptop,

### `const LOCALES = ["en", "ne"] as const;`

and the two languages.

### `for (const page of REVIEWED_PAGES) {`

For each page, its name (the route, or its label when a route is reviewed twice), and what it is allowed:

### `test.describe(name, () => {`

a group per page, signed in as its visitor when it has one,

### `for (const theme of THEMES) {`

then a group per theme and width, with the browser set to them,

### `for (const locale of LOCALES) {`

then a test per language.

### `if (page.status) guard.allow(`

A page meant to answer 401, 403 or 404 makes the browser log its status: allowed for that page.

### `const path = await resolvePath(page, harness);`

The page's address for this run.

<!-- marquee:start -->
### `Marquee resolves "system" to dark`

Marquee reads "system" as dark, so its light pass sets the theme cookie itself.
<!-- marquee:end -->

### `await reviewPage(browserPage, localizedPath(path, locale), {`

The checks, on the page's address in the test's language, with the page's own allowances where it has them.

## e2e/support/review.ts#review
<!-- lines: all -->

### `export async function reviewPage(`

One page's review: its address, the status it must answer (200 unless the list says otherwise), whether it is live, what its first load may call, and its query budget.

### `Warm-up load: the measured load`

A first load warms the fonts into the cache, so the layout shift measured next doesn't depend on how busy the machine is.

### `A live page`

A live page holds a stream open and never goes quiet, so it is given a moment instead of waiting for the network to idle.

### `const audit = startAudit(page);`

An audit's recorder (off unless `AUDIT_DIR` is set), and the server functions the next document calls, by name.

### `const response = await page.goto(`

The measured load.

### `expect(response?.status(),`

The status, first: a page that answers 500 has nothing else to check. The checks after it are `expect.soft`: they all run, and the test reports every failure at once.

### `The first load asks for nothing`

A page the server rendered with its data calls no server function before it is idle (MUST 1). A page that must call one says why in `FIRST_LOAD_ASKS`.

### `Its server render stays within its query budget`

The server counts its queries in the `Server-Timing` header: a loader that reads row by row goes over the budget.

### `Fonts settle and hydration finishes`

The fonts loaded and two frames drawn, so what is measured is the page at rest.

### `const overflow = await page.evaluate(() => {`

Sideways scroll: when the page is wider than the window,

### `const name = (element: Element) =>`

the elements past its right edge are named,

### `Named first: what can widen the page.`

the ones that can widen it first (an element inside a box that scrolls sideways can't), five at most.

### `expect.soft(overflow,`

None may be found.

### `const layout = await page.evaluate(() => window.__e2e);`

The layout shift the guard's observer summed in the page since its first script, at most 0.01, with each shift's elements named in the failure.

### `Legacy mode: axe runs in the page`

axe, with WCAG 2.2 AA and its best practices, in the faster of its two modes,

### `const violations = axe.violations.map(`

each violation with its rule, its impact and the first five elements,

### `expect.soft(violations, "axe violations")`

and none allowed.

### `await audit?.finish(`

An audit run records the page here.

### `Keyboard: the first tab stop`

Last, the keyboard: the first Tab lands on a link,

### `const skipLink = await page.evaluate(() => {`

whose target is the page's `<main>`,

### `expect.soft(skipLink,`

or the failure says what the first stop was.

## e2e/visual/visual.spec.ts
<!-- lines: all -->

### `Visual snapshots (Part 9 Task 123a`

What it is for: a change to a token, a font or a shared component shows as a picture. Only `pnpm test:visual` runs it, and each platform keeps its own images, since Chrome draws text differently on each.

### `import type { Page }`

The page's type, the harness's address (for the theme cookie) and the suite's `test`.

### `A page, its theme, and what else`

A snapshot: its name, the page, the theme, and a part that changes between runs, masked and also set to a fixed text, since its width would move what is beside it.

### `type Snap =`

The shape.

### `The browser's clock, fixed`

A page that draws the time of day (the home page's sky) needs the browser's clock fixed, or a picture taken at night fails by day.

### `const NOON =`

Noon, in Kathmandu's offset.

### `const PUBLIC: ReadonlyArray<Snap> = [`

The pages a visitor sees: the sign-in page.

<!-- portfolio:start -->
### `{ name: "portfolio-home-en-light"`

Before it, the portfolio's home, in English and light, and in Nepali and dark.
<!-- portfolio:end -->

### `const ADMIN: ReadonlyArray<Snap> = [`

and two of the admin, signed in: Test CRUD's list, drawn by the kit's table,

### `mask: "tr[data-row-id]`

with its Updated column masked and pinned, since the seeded rows are as old as the run's database,

### `{ name: "kit-form-en-dark"`

and its form, in dark.

### `Opens the page in its theme`

Before a picture, the page is made still:

### `await page.context().addCookies(`

its theme as a cookie and as the system's, no motion,

### `await page.setViewportSize(`

a laptop's window, the clock fixed at noon,

### `await page.goto(snap.path,`

the page loaded and quiet, its fonts in,

### `The server drew the sky of its own hour`

and, on a page with the sky, its phase is day: the server drew its own hour, the hydrated page follows the browser's clock.

### `if (snap.mask && snap.pinned) {`

The changing part set to its fixed text, in every cell.

### `const shoot = async`

One snapshot: the page made still,

### `What changes between runs by design`

then compared with the stored image,

### `animations: "disabled",`

with animations stopped and no caret,

### `mask: [page.locator("time")`

every `<time>`, everything marked `data-live` and the snapshot's own part masked,

### `maxDiffPixels: 0,`

and not one pixel allowed to differ.

### `test.describe("visual snapshots", () => {`

A test per public page,

### `test.describe("visual snapshots of the admin"`

and per admin page, as the admin.

## scripts/test-visual.ts
<!-- lines: all -->

### `#!/usr/bin/env node`

Run by Node, as `pnpm test:visual`.

### `pnpm test:visual`

Other arguments go to Playwright: `--update-snapshots` takes new pictures after an intended change.

### `(G23) the installed Chrome`

Two sets of pictures: the installed Chrome's on Windows, and Chromium's in Playwright's Linux image, which every machine and CI can take alike.

### `import { playwright, withPlaywrightServer }`

Playwright's command line, and the container that holds its Linux browsers.

### `const linux = process.argv.includes("--linux");`

`--linux` is this script's; the rest go on.

### `const test = (env: NodeJS.ProcessEnv) =>`

The run: the project the flag picks, with the variable that makes the config add it.

### `process.exit(`

On Linux pictures, the run's browsers are in the container; otherwise the installed Chrome.

## playwright.config.ts#visual
<!-- lines: all -->

### `The visual snapshots, only when`

The `visual` project exists only when the script sets `VISUAL`, so `pnpm test:e2e` never runs it. No retry: a picture that differs once is a difference.

### `The same snapshots in Chromium in Playwright's Linux image`

The Linux project: the same tests,

### `snapshotPathTemplate:`

stored under the project's name,

### `use: devices["Desktop Chrome"],`

in Playwright's own Chromium (the container has no installed Chrome).

## playwright.config.ts#browsers
<!-- lines: all -->

### `The flows in Firefox and WebKit`

Two more projects for the flows, only when `pnpm test:browsers` sets `BROWSERS`.

### `The PWA flows stay Chromium's`

Each leaves out the PWA flows (`testIgnore`): Playwright runs service workers in Chromium only, and the install checks are Chrome's own.

### `name: "flows-firefox",`

Firefox,

### `name: "flows-webkit",`

and WebKit, Safari's engine.

## scripts/test-browsers.ts
<!-- lines: all -->

### `#!/usr/bin/env node`

`pnpm test:browsers`.

### `pnpm test:browsers`

The flows in Firefox and WebKit; Playwright's own arguments pass through.

### `The browsers are Linux's everywhere.`

Why Linux's browsers on every machine: Playwright's WebKit on Windows crashes on some navigations and its Tab skips links.

### `import { playwright, withPlaywrightServer }`

Playwright's command line, and the container.

### `const args = process.argv.slice(2);`

Both projects, unless the caller named one.

### `const test = (env: NodeJS.ProcessEnv) =>`

The run, with `BROWSERS` set so the config has the projects.

### `function onLinux(): number {`

On Linux (CI), Playwright installs its Firefox and WebKit here (with their system libraries on CI) and runs them directly.

### `process.exit(`

Elsewhere, the browsers run in the container.

## scripts/lib/playwright-server.ts#server
<!-- lines: all -->

### `Starts the image's Playwright server`

What it does: a container with Playwright's browsers, the test run pointed at it, the container removed.

### `export function withPlaywrightServer(`

Its name, its port and the tag of its messages, and the run, given the environment to use.

### `const installed = JSON.parse(`

The image's Playwright must be the installed one: the tests and the browsers speak one protocol.

### `if (installed !== VERSION) {`

If not, say how to pin the new image, and stop.

### /^ {2}docker\(\["rm"/

A container left by a stopped run is removed first.

### `const started = docker([`

The container: in the background, removed when it stops, its port on this machine only, as the image's own user,

### `run-server --port`

running Playwright's browser server.

### `if (started.status !== 0) {`

Docker not running is the usual reason it doesn't start.

### `try {`

Wait for the server to listen,

### `console.log(`

then run the tests with Playwright's two variables: the browsers are at this address,

### `PW_TEST_CONNECT_EXPOSE_NETWORK:`

and they reach this machine's `localhost` (the harness) through Playwright's tunnel.

### `} finally {`

The container goes, whatever happened.

## playwright.config.ts#network
<!-- lines: all -->

### `The network faults (G41)`

The `network` project exists only when `pnpm test:network` sets `NETWORK`. A fault fails a service for every page of the harness, so the script runs one worker.

## scripts/test-network.ts
<!-- lines: all -->

### `#!/usr/bin/env node`

`pnpm test:network`.

### `pnpm test:network`

What it runs, and why one worker.

### `import { spawnSync }`

Playwright's command line, run by Node,

### `const result = spawnSync(`

with the `network` project, one worker, and the caller's arguments,

### `{ stdio: "inherit", env:`

and `NETWORK` set.

### `process.exit(result.status`

Playwright's exit code is the script's.

## e2e/network/writes.spec.ts#helpers
<!-- lines: all -->

### `test.use(signedIn("admin"));`

As the admin, on Test CRUD's list.

### `const SERVER_FN = "**/_serverFn/**";`

Every server function's address, as a route pattern.

### `const open = (page: Page, path: string)`

A navigation that waits until the network is quiet.

### `const fillCreate = async`

The form, with a title,

### `A new item through the form, landed`

then created and landed (its mark gone), and the list filtered to it: the row is returned, to read its status in.

### `const publish = async`

Publish, from the row's menu.

### `Every write the page sends is answered 503`

The server down, for writes only: each POST to a server function gets a 503; reads go on as usual.

## e2e/network/writes.spec.ts#down
<!-- lines: all -->

### `test("a write the server answers 5xx`

The 503s make the browser log their status: allowed. An item is made while the server is still up.

### `await serverDown(page);`

Then the server goes down, and the item is published.

### `Optimistic: the change shows at once`

The row reads Published at once; the write engine tries again, and after its last try (about seven seconds) the row's mark says it failed.

### `await mark.getByRole("button", { name: "Discard"`

Discard: the mark goes and the row is a draft again, as the server has it.

### `// Nothing reached the server.`

The server back, the list loaded again: still a draft.

## e2e/network/writes.spec.ts#lost
<!-- lines: all -->

### `test("a create whose answer is lost`

A connection cut on the way back is reported as a network error: allowed.

### /^\s*const title = /

The form filled in,

### `The first write reaches the server`

and the first write let through to the server (`route.fetch()`), which makes the row, then its answer cut.

### `await page.getByRole("button", { name: "Create"`

Create: the write engine doesn't know whether it landed, so it sends it again, with the same id,

### `expect(lost).toBe(1);`

and only the first one was cut.

### `await page.unroute(SERVER_FN);`

One row, not two: the repository's `insertOnce` made nothing of the second.

## e2e/harness/faults.ts#serve
<!-- lines: all -->

### `The fault controls, then the faults themselves`

Every request to the harness passes here first: true when it was answered here, false when the stand-in answers it.

### `export async function serveFaults(`

The request's address, the request, and its answer.

### `if (url.pathname === "/e2e/faults") {`

The controls. DELETE clears every fault.

### `const body = JSON.parse(`

POST sets one: a known service and mode,

### `if (!(service in FAULT_SERVICES)`

or a 400 that names what wasn't known.

### `faults.set(service,`

A fault ends by itself after two minutes, so a stopped run can't leave a service down.

### `const service = serviceOf(`

The stand-in a request is for, and its fault if it has one.

### `if (fault.until < Date.now()) {`

Expired: gone, and answered as usual.

### `if (request.method === "OPTIONS") return false;`

A browser's CORS check still passes, so the browser reads the failure itself.

### `if (fault.mode === "down") {`

Down: a 503 with an error body, as the real service would send.

### `if (fault.mode === "reset") {`

Reset: the connection cut, a network error to the app.

### `await new Promise((resolve) => setTimeout(resolve, fault.ms));`

Slow: a wait, then the stand-in answers, unless the app gave up first (its own timeout) and closed the connection.
