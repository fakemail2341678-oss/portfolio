# Tests in Vitest: unit, components, server, Postgres

Notes for the module "Tests in Vitest", its first four lessons: the projects of `pnpm test` and `pnpm test:postgres` in `vitest.config.ts`, their setup files (`tests/setup/`), the test database (`tests/utils/test-db.ts`, `test-postgres.ts`, `outcome.ts`) and one test of each kind. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## vitest.config.ts#shared
<!-- lines: all -->

### `What every project of`

The options the three projects of `pnpm test` spread into their own, and `postgres` and `fuzz` with them.

### `const nodeTests = {`

A plain object, not a project: each project picks it up with `...nodeTests` and overrides what it must.

### `Worker threads, not child processes`

Vitest runs test files in workers. Threads start faster than processes, so they are the default here; the projects that run PGlite override it (`WASM_POOL`).

### `restoreMocks: true,`

After each test, every `vi.spyOn` and `vi.fn` goes back to its original: no test inherits another's fake.

### `unstubEnvs: true,`

After each test, every `vi.stubEnv` is undone, so a test can set a variable without cleaning up.

### `jsdom interaction tests (calendar`

Fifteen seconds a test, not Vitest's five: typing through a date picker on a busy machine takes time, and a timeout there was a slow machine, never a bug.

## vitest.config.ts#unit
<!-- lines: all -->

### `is three projects, one per kind`

Why three: each loads only the setup its kind needs, and each takes as many workers as the machine's free memory allows for that kind (`workersFor`). Projects with different worker counts run one after another, in `groupOrder`. A file's first-line `// @vitest-environment jsdom` gives it a DOM whatever its project.

### `projects: [`

Every project of the repository, in one list: the three of `pnpm test`, then those its own command picks with `--project` (`postgres`, `fuzz`, `api`, `stories`).

### `Pure logic and the guard tests`

The unit project: logic, and the tests that read the source as text (the standard, the routes' head rules, the messages).

### `extends: true,`

The project inherits the root config: its plugins (Paraglide's messages, the learn plugin), the `@/` aliases and Zod's jitless alias.

### `test: {`

The project's own test options.

### `...nodeTests,`

The shared options above.

### `name: "unit",`

Its name in the report and for `--project unit`.

### `include: [`

Every test file under `tests/unit`, TypeScript or TSX.

### `environment: "node",`

No DOM: a file that needs one says so on its first line.

### `setupFiles: [`

Run before each file: a valid environment (`env.ts`), and the DOM setup, which does nothing without a DOM (`dom.ts`).

### `One module graph per worker`

`isolate: false`: a worker imports a module once and every file it runs shares it. Importing was over half these tests' time. The price: a file must not leave a module changed for the next one.

### `maxWorkers: workersFor("unit"),`

As many workers as free memory allows, measured per kind of worker (`scripts/lib/workers.ts`); `GATE_WORKERS` overrides it.

### `sequence: { groupOrder: 0 },`

The first group: the lightest project runs first, so a broken rule fails before the slower suites start.

## tests/setup/env.ts#baseline
<!-- lines: all -->

### `Baseline server env for tests.`

The server's environment schema (`src/server/env.ts`) checks `process.env` when it is imported and stops on a missing value, as the app's start does. So before any test file, the variables it requires are set, to values no developer's shell can change.

### `const defaults: Record<string, string> = {`

The required variables, with harmless values.

### `DATABASE_URL:` to `VITE_SITE_URL:`

A database URL nothing connects to (tests make their own databases), an email sender, a secret long enough for Better Auth, and the site's address and name.

### `for (const [key, value] of Object.entries(defaults))`

Set, not defaulted: a value already in the shell is overwritten, so CI and a laptop test the same thing.

## tests/unit/test-crud-schema.test.ts
<!-- lines: all -->

### `import { afterEach, describe, expect, it } from "vitest";`

Vitest's API, imported: the globals are off, so every name a test uses is imported.

### /^import \{$/

What is tested: the feature's schemas, from the feature's own `schema.ts`.

### `import { testCrudList }`

The list's URL schema, from `search.ts`; then `newId`, which makes the id a create sends, and `slugify`.

### `import { overwriteGetLocale }`

Paraglide's switch for the locale the messages are read in.

### `afterEach(() => {`

After every test, English again, so a test that switched to Nepali doesn't leave it for the next one.

### `const valid = {`

One valid item, every field set: each test changes the fields it is about and keeps the rest valid, so a failure is about that field only.

### `const messages = (result`

A failed parse's issues as `{ path: message }`, so a test can compare the messages a user would read, field by field.

### `describe("slugify"`

One `describe` per subject, one `it` per behaviour, its title a sentence of what holds: Latin titles become lowercase ASCII, accents folded, at most 80 characters.

### `it("returns an empty slug for non-Latin titles`

A Nepali title has no Latin letters to keep: the slug is empty, and the form asks the admin to type one.

### `describe("testCrudInputSchema`

The schema the form and the server function share. First the case that must pass.

### `it("reports localized field errors"`

A bad value in five fields at once: the three messages a user reads are compared word for word, and the other two only by field, since their wording isn't this test's subject.

### `it("reports in Nepali when the locale is ne"`

The same schema, in Nepali: the message is made when the check fails, in the locale of that moment, with the limit in Nepali digits.

### `it("images are attachment ids with alt text`

What an image is on the way to the server: an attachment's id and its alt text in both languages, at most eight, alt text at most 200 characters.

### `const form = {`

The form holds more than the server takes: each image carries its preview for the editor.

### `expect(testCrudFormSchema.safeParse(form).success).toBe(true);`

The form's schema takes it; `toTestCrudInput` strips the preview and trims the alt text, so the server never sees it. Then the refusals: an id that isn't one, nine images, a long alt text.

### `describe("testCrudCreateSchema (decision 0304)"`

A create may carry its own id, so an optimistic row has the id the server will keep: a UUIDv7 from `newId()`, or none.

### `it("refuses any other id"`

A random UUID (version 4) and a short string are refused: a client can't choose an id that sorts out of time order, or one that isn't an id.

### `describe("admin list search params"`

The list's URL schema: `search` parses the URL, `input` checks what the server function receives, `defaults` is the empty list.

### `it("fills defaults and corrects invalid values`

A URL is typed, shared and edited by hand, so the parser never fails: a bad value becomes the default, an unknown param (a `utm_source`) is dropped, a good one is kept.

### `it("the server function input requires an allowed page size`

The server function is stricter than the URL: a page size it doesn't offer, or a key it doesn't know, is refused.

## tests/unit/list-properties.test.ts#forgiving
<!-- lines: all -->

### `What a hand-edited or stale URL can hold`

The input domain: whatever the router's parser can hand a param.

### `const urlValue = fc.oneof(`

`fast-check` picks one of these each time: a string, a number, a boolean, nothing, a list, an object, and shrinks a failing one to the smallest that still fails.

### `describe("list params are forgiving"`

The property: every param parses every value into its own domain, and never throws. `fc.assert` runs the function for a hundred values; the first `expect` that fails fails the test with the value that broke it. A search text is at most its length and trimmed.

### `const page = pageParam(500)`

A page is a whole number from 1 to the limit.

### `const size = pageSizeParam(sizes)`

A page size is one the list offers, or none.

### `expect(sorts).toContain(`

A sort is one of the list's, the default for anything else.

### `const number = numberParam(`

A number is finite and within its bounds, or none.

### `const date = dateParam()`

A date is `YYYY-MM-DD`, or none.

### `expect([true, false, undefined])`

A boolean is true, false or not there.

### `const cursor = cursorParam()`

A cursor is the characters a cursor is made of, at most 400, or none.

### `it("a multi-value param is a list of valid, distinct items`

The tags param: whatever comes in, out comes a list of at most five valid tags with no repeat. The first run of these properties found that `?tags=1.50` came back as `1.5`.

## vitest.config.ts#components
<!-- lines: all -->

### `Components in jsdom.` to `...nodeTests,`

The same root config and shared options as the unit project.

### `name: "components",` to `include:`

Every test file under `tests/components`.

### `environment: "jsdom",`

Every file gets a DOM: `document`, `window`, events, but no layout and no paint.

### `setupFiles: [`

The same two files: here `dom.ts` finds a window and sets up Testing Library.

### `maxWorkers: workersFor("components"),` to `sequence:`

A jsdom worker holds more memory than a unit one, so it gets its own count, and runs second. Each file is isolated: run in a shuffled order without isolation, a file failed.

## tests/setup/dom.ts
<!-- lines: all -->

### `Component-test setup`

What a component test needs before its first render, and nothing for a file without a DOM.

### `import { afterEach } from "vitest";`

The one import every file pays for.

### `if (typeof window !== "undefined") {`

Only in a DOM: a server file runs none of this.

### `await import("@testing-library/jest-dom/vitest");`

Matchers for the DOM: `toBeInTheDocument`, `toHaveValue`, `toHaveAttribute`.

### `const { cleanup }`

Unmounts what a test rendered once it ends, so the next test starts on an empty page.

### `class ResizeObserverStub`

jsdom has no `ResizeObserver`; Radix measures with one. A stub that observes nothing, set only when the real one is missing (`??=`).

### `The sidebar asks whether this is a phone`

jsdom has no `matchMedia`: every media query answers "no", which reads as a wide, light screen.

### `The router restores scroll position`

`scrollTo` does nothing in a page with no layout.

### `const proto = window.HTMLElement.prototype;`

Element methods Radix calls and jsdom lacks: scrolling an option into view, capturing the pointer while a slider is dragged.

### `input-otp probes`

The one-time-code field looks for a password manager's badge at a point on the page; there is nothing at any point.

### `ProseMirror (Tiptap) measures`

The rich-text editor asks where the selection is to scroll to it: empty rectangles answer.

## tests/components/crud/use-crud-form.test.tsx
<!-- lines: all -->

### `@vitest-environment jsdom`

Already jsdom in this folder; the comment keeps the file right if it moves.

### `import { DbProvider }`

The providers the hook needs: TanStack DB, TanStack Query, and the router's pieces to build a small app.

### `import { act, render, screen, waitFor }`

Testing Library: `render` mounts, `screen` finds, `waitFor` retries an assertion until it passes, `act` lets React settle; `userEvent` types and clicks as a person does.

### `import { describe, expect, it, vi } from "vitest";`

Vitest's API.

### `@/components/crud/use-crud-collection`

What is tested (`useCrudForm`, `CrudForm`), and the real pieces around it: the form kit, the collection helpers, `AppError` and the DB client.

### `useCrudForm's optimistic save`

The behaviour under test, in two sentences: the form closes at once with the row shown, and a refusal opens it again where it was, with the input and the error.

### `vi.mock("sonner"`

Toasts are not this test's subject: the library is swapped for functions that do nothing.

### `type Thing =`

A tiny feature of the test's own: a row, the form's values, and a collection keyed like a real list's.

### `function NewThing(`

A create form written the way a feature writes one.

### `const { history } = useRouter();`

The router's history, to close the form by going to the list.

### `const rows = useCrudCollection(things);`

The list's rows, where the optimistic row goes.

### `const crud = useCrudForm({`

The hook under test: the values as they are, the server function passed in, nothing to invalidate.

### `optimistic: {`

What makes it optimistic: insert the row at once, and close the form at once.

### `const form = useAppForm(`

The form, with the hook's submit wiring spread in.

### /^\s*return \($/

The form as a user sees it: two fields and a button, inside `CrudForm`, which shows the form's errors.

### `<CrudForm form={form} crud={crud}>`

The kit's field components, labelled "Title" and "Slug", so the test finds them by label.

### `const renderApp = async`

Mounts the app at `/new`, fills the form and presses Create: every test starts from there.

### `const queryClient = new QueryClient();`

A fresh cache per test.

### `queryClient.setQueryData(`

The list's first page, already loaded and empty, as a loader would have left it.

### `const db = createDbClient(queryClient);`

TanStack DB over that cache, and the collection loaded from it.

### `const root = createRootRoute(`

Two pages: the list at `/list` and the form at `/new`.

### `const router = createRouter({`

A router over memory history, opened at `/new`: no browser address bar needed.

### /^\s*render\($/

Mounted inside the providers, as the app mounts a page.

### `const user = userEvent.setup();`

Types into the fields, found by their labels, and presses Create, found by its role and name.

### `return { collection, router };`

What the tests look at afterwards: the rows and where the router is.

### `A server answer held until`

A promise the test resolves when it chooses: until then the server function waits, and the test sees the screen as a user does before the answer.

### `describe("useCrudForm, optimistic"`

Two cases: the server agrees, the server refuses.

### `it("closes at once with the row in the list`

The server waits; the list shows before it answers.

### `const [sent] = server.mock.calls[0]`

The create sent a UUIDv7 made in the browser, and the collection already holds the row under that id.

### `await waitFor(() => expect(server).toHaveBeenCalledTimes(1));`

Then the server answers: one call, no retry.

### `expect(router.state.location.pathname).toBe("/list");`

And the form stays closed.

### `it("a refusal opens the form again`

This server refuses, as a taken slug is refused, with the error on the slug field.

### `throw new AppError("CONFLICT"`

The list shows first, as before; then the refusal arrives.

### `await waitFor(() => expect(router.state.location.pathname).toBe("/new"));`

The router goes back to the form's address.

### `expect(await screen.findByLabelText("Title")).toHaveValue("Hello");`

What the user typed is still there.

### `expect(await screen.findByText("Already taken"))`

The server's message, under its field.

### `expect(collection.size).toBe(0);`

And the optimistic row is gone.

## vitest.config.ts#wasm-pool
<!-- lines: all -->

### `The projects that run PGlite`

PGlite is WebAssembly, and Node 24 crashes when a worker thread that ran WebAssembly ends beside another. A child process per worker avoids it.

### `const WASM_POOL`

`forks`: child processes, which the server and fuzz projects spread in after `nodeTests`.

## vitest.config.ts#server
<!-- lines: all -->

### `Services and server functions on PGlite.` to `...WASM_POOL,`

The shared options, then child processes instead of threads.

### `name: "server",` to `include:`

Every test file under `tests/server`.

### `exclude: [FUZZ],`

Except the fuzz suite, which takes minutes and runs on its own (`FUZZ` is its path, named once at the top of the config).

### `environment: "node",` to `setupFiles:`

Node, and the same two setup files.

### `One migrated PGlite database per run`

Global setup runs once for the whole run, before any file: it migrates a database and hands every file its location.

### `maxWorkers: workersFor("server"),` to `sequence:`

A PGlite worker holds the most memory of the three, so it gets the fewest workers, and runs last.

## tests/setup/pglite.ts
<!-- lines: all -->

### `import { createHash }`

Node's hashing, files and paths.

### `import { drizzle } from "drizzle-orm/pglite";`

Drizzle over PGlite, and its migrator: the same migrations production runs.

### `import type { TestProject }`

What Vitest hands a global setup: the project, to provide values to its files.

### `import { newPglite }`

The repository's way to start PGlite, with the `pg_trgm` extension the search indexes need.

### `Global setup of the server and fuzz projects`

What this file does: one migrated data directory for the whole run.

### `Starting PGlite runs`

Why: starting a fresh Postgres and running every migration took seconds a file; loading a ready directory takes 0.4 s, and it is built only when the migrations or PGlite change.

### `declare module "vitest"`

Tells TypeScript what `inject("pgliteSnapshot")` returns in a test.

### `Path of the migrated PGlite`

The path of the snapshot: a gzipped tarball of the data directory.

### `const MIGRATIONS`

The committed migrations.

### `const CACHE_DIR`

Where the snapshot is kept between runs, beside Vite's caches.

### `leave package.json out`

PGlite's version, read from its package file on disk, since the package won't export it.

### `The migrations and the PGlite version`

The snapshot's name comes from both: a data directory opens only in the Postgres version that wrote it.

### `const snapshotHash = () => {`

A hash of everything that would change the snapshot.

### `const hash = createHash("sha256");`

The PGlite version first.

### `const walk = (dir: string)`

Then every file under `drizzle/`, its path and its bytes, in a fixed order, so the same folder always gives the same hash.

### `walk(MIGRATIONS);`

The migrations folder, walked.

### `return hash.digest`

Sixteen hex characters are enough to tell snapshots apart.

### `export default async function setup`

What Vitest runs once, before the first file.

### `const snapshot = join(`

The snapshot for these migrations and this PGlite.

### `if (!existsSync(snapshot))`

Built only when it isn't there yet.

### `const client = newPglite();`

A fresh Postgres in memory.

### `await migrate(`

Every migration, as production runs them.

### `const dump = await client.dumpDataDir`

The whole data directory as one gzipped tarball, then the database is closed.

### `mkdirSync(CACHE_DIR`

The cache folder, made if it is missing.

### `Written aside, then renamed`

Written under a temporary name, then renamed in one step: a run stopped mid-write leaves no broken snapshot under the real name.

### `project.provide(`

Every file of the project can now `inject("pgliteSnapshot")`.

## tests/utils/test-db.ts#create
<!-- lines: all -->

### `A Postgres with the committed migrations`

What a test file gets: a migrated database with one admin user, on PGlite, or on real Postgres under `pnpm test:postgres`, without changing the test.

### `On PGlite it starts from`

Where it comes from: the snapshot (PGlite) or the template (Postgres). `seed` adds the file's own fixtures, again after every reset.

### `export async function createTestDb`

The admin's id is `admin-1` unless the file says otherwise.

### `const database = await openDatabase("template");`

A database with every migration applied, and its raw client.

### `The SQL sent while countQueries runs`

The queries counted while `countQueries` runs; undefined otherwise, so nothing is kept.

### `The same queries with their parameters`

The same with their parameters, which `pnpm db:explain` reads to run `explain` on each.

### `const logger: Logger = {`

Drizzle's logger: it sees every query the code sends through `db`.

### `node-postgres's transactions log`

A transaction's own `begin` and `commit` are left out: node-postgres logs them and PGlite doesn't, and a budget counts what the code writes.

### `sent?.push(query);`

Kept only while counting.

### `const db = database.drizzle(logger);`

The Drizzle client tests pass to repositories and services.

### `const insertFixtures = async`

The admin user, then the file's own fixtures.

### `await insertFixtures();`

Once now, and again after every reset.

### `const { rows } = await client.query`

The name of every table, quoted for SQL.

### `const sequences = await`

And every sequence, the counters behind serial columns.

### `Empties every table and restarts`

How a reset empties the database, and why this way: deleting with the checks off took 4 to 5 ms where truncating every table took 80 to 100, before every test.

### `const wipe = [`

One script: a `delete` for every table and a restart for every sequence.

### `const asReplica`

Runs SQL as a replica would: no foreign-key check and no trigger, so the tables can be emptied in any order.

## tests/utils/test-db.ts#reset
<!-- lines: all -->

### `Empties every table, then adds`

What a file calls in `beforeEach`.

### `reset: async () => {`

The test database's `reset`.

### `await asReplica(wipe);`

Every table emptied, every counter back to its start.

### `await insertFixtures();`

The admin and the file's fixtures back: the same rows, the same ids, before every test.

## tests/utils/test-db.ts#budget
<!-- lines: all -->

### `fails when it sent more than`

A query budget: a list that reads its related rows once per row, instead of once per page, sends more queries as the page grows, and fails here before it is slow anywhere.

### `const page = await expectQueries(testDb, 3`

How a test uses it: the database, the budget, and the work.

### `export async function expectQueries<T>(`

It needs only the test database's `countQueries`, so a test can pass anything that has it.

### `const { result, queries }`

Runs the work and collects what it sent.

### `expect(queries.length`

At most the budget; the failure message lists every query, so the extra one is easy to see.

### `return result;`

The work's own result, so the test goes on checking it.

## tests/utils/outcome.ts
<!-- lines: all -->

### `import { isAppError }`

How a refusal is told from a bug.

### `How a call ends, for the access`

Two helpers the access matrices and refusal tests share. Anything but an `AppError` is rethrown, so a crash never passes for a refusal.

### `The refusal's code`

`code(promise)`: the refusal's code, or "ok".

### `export const code = async`

It awaits the call: no error is "ok".

### `return error.code;`

An `AppError` gives its code; anything else is thrown again and fails the test.

### `The localized reason`

`reason(promise)`: the message a user would read.

### `export const reason = async`

The same shape, reading the form's error.

### `Intl puts a no-break space`

The form error, or the code when there is none; a no-break space becomes a plain one, so a test can write the amount as it reads.

## tests/server/test-crud-service.test.ts#setup
<!-- lines: all -->

### `The Test CRUD server functions' work`

What this file tests: the service, on a real database and the real Cloudinary client over a fake API. Who may call is tested elsewhere.

### `const captureServerEvent = vi.hoisted(`

A spy, made before the mocks below run (`vi.mock` is moved to the top of the file, so what it uses must be too).

### `vi.mock("@/server/analytics/posthog"`

The analytics module, swapped for the spy: no event leaves, and a test can check which was sent.

### `let testDb:`

The file's database and its fake Cloudinary, set before the tests.

### `beforeAll(async () => {`

One database for the whole file. Sixty seconds: the first file in a worker loads the snapshot.

### `afterAll(() => testDb.close());`

Closed when the file ends.

### `beforeEach(async () => {`

Before every test:

### `await testDb.reset();`

the database as it started,

### `cloud = createFakeCloudinary();`

a fake Cloudinary with no uploads,

### `captureServerEvent.mockClear();`

and no events recorded.

### `Who acts in the calls below`

The actor: the database's admin.

### `A call's services`

What a server function hands its service, built by the test: the database, the actor, the image store over the fake.

## tests/server/test-crud-service.test.ts#test
<!-- lines: all -->

### `describe("create"`

The service's `create`.

### `it("saves the item with its uploaded images`

A create with an image.

### `const image = await upload();`

An upload done the whole way: signed, put in the fake Cloudinary, confirmed.

### `const created = await testCrud.create`

The service called as the server function calls it.

### `expect(created.images`

The image is saved with the item.

### `expect(captureServerEvent).toHaveBeenCalledWith`

And the analytics event names the item and its status.

### `it("reports NOT_FOUND for unknown items"`

A missing id is a refusal with its code.

### `await expect(testCrud.get(`

`rejects.toMatchObject` compares only the code, not the message.

## vitest.config.ts#postgres
<!-- lines: all -->

### `the server tests once more, on real Postgres 17`

The same files as the server project, on the database production runs. Not in `pnpm test`: it needs Docker.

### `extends: true,` to `...nodeTests,`

The shared options, on threads: no WebAssembly here.

### `name: "postgres",` to `exclude:`

The same files as `server`, without the fuzz suite.

### `environment: "node",` to `setupFiles:`

Node, and the same setup files.

### `globalSetup: ["tests/setup/postgres.ts"],`

The difference: this global setup starts Postgres and provides it, and `createTestDb` finds it.

### `maxWorkers: workersFor("server"),` to `sequence:`

As many workers as the server project, in a group of its own.

## tests/setup/postgres.ts
<!-- lines: all -->

### `import { PostgreSqlContainer }`

Testcontainers' Postgres: starts a container, waits until it accepts connections, and gives its address.

### `import { drizzle } from "drizzle-orm/node-postgres";`

Drizzle over node-postgres, the driver production uses, and its migrator.

### `import pg from "pg";`

The driver itself, for a pool.

### `import type { TestProject }`

The project to provide to, and the shape of what is provided.

### `Global setup of`

What runs once before the run: Postgres 17 in Docker, every migration from zero on a template, and its address for every file.

### `The image is the one CI`

The same image as CI's end-to-end database. It sorts text by language rules where PGlite sorts by byte, so an order that holds only on PGlite fails here. Durability is off: nothing here outlives the run.

### `const IMAGE`

The image.

### `const TEMPLATE`

The database the migrations run on, copied for each test file.

### `export default async function setup`

The global setup.

### `let container:`

The running container, kept to stop it at the end.

### `container = await new PostgreSqlContainer(IMAGE)`

Starts Postgres 17,

### `.withDatabase(TEMPLATE)`

with the template database made,

### `.withCommand([`

and the server started with its own settings:

### `"fsync=off",`

no waiting for the disk on a commit, no full pages written: a database thrown away needs no durability.

### `Every worker's files hold pools`

Room for every worker's pools.

### `.start();`

Waits until it accepts connections.

### `} catch (error) {`

Without Docker, a message that says what to do, with the error kept as its cause.

### `const pool = new pg.Pool`

One connection to the template.

### `await migrate(drizzle({ client: pool })`

Every migration, from zero.

### `A database is copied only while`

The connection is closed whatever happened: Postgres copies a template only while nothing is connected to it.

### `const url = new URL(`

The server's address, at the `postgres` database, where databases are made and dropped.

### `project.provide("postgres"`

Every file can now `inject("postgres")`: where the server is and which database to copy.

### `return async () => {`

What Vitest runs when the run ends: the container stops, and everything in it is gone.

## tests/utils/test-postgres.ts
<!-- lines: all -->

### `import { randomBytes }`

Random names for databases, the driver, and `inject` to read what the global setup provided.

### `The real Postgres of`

The other half of the Postgres setup: what each file does with what it provided. In the other projects there is nothing to read, and they run on PGlite.

### `export type PostgresTarget = {`

What the global setup provides.

### `A superuser's URL`

Where to create and drop databases.

### `The database the migrations ran on`

The template each file's database is copied from.

### `declare module "vitest"`

Tells TypeScript what `inject("postgres")` returns: optional, since only this project provides it.

### `The raw SQL a test runs beside Drizzle`

Two calls a test can make on either database.

### `export type TestClient = {`

The common shape of PGlite's client and a pool on Postgres.

### `query<T>(sql: string`

One statement with parameters, and its rows.

### `exec(sql: string): Promise<unknown>;`

A script of several statements.

### `runs its tests; undefined when`

How `createTestDb` asks which database to use.

### `Runs one statement as the superuser`

For creating and dropping databases.

### `async function asSuperuser`

A client of its own, connected, used once and closed whatever happens.

### `A database of its own on the real Postgres`

One file's database: a copy of the template, or empty for a test that migrates itself.

### `export async function newPostgresDatabase`

Called by `createTestDb` and `createEmptyDb` under this project.

### `randomBytes(8)`

A unique name, so files running side by side never meet.

### `Without a template Postgres copies`

Created from the template: every table and every migration's record, without running one.

### `const url = new URL(target.url);`

The address of the new database.

### `const pool = new pg.Pool`

A pool of five connections, as the app's.

### `A test that ends mid-query`

An error from an idle connection to a database already dropped is ignored, so it can't fail the next file.

### `const client: TestClient = {`

The raw client over the pool: `query` returns rows and the count, as PGlite's does.

### `The simple protocol`

`exec` sends a script without parameters, which Postgres takes as several statements.

### /^\s*return \{$/

The pool for Drizzle, the raw client,

### `close: async () => {`

and `close`, which ends the pool and drops the database.

## tests/utils/test-db.ts#open
<!-- lines: all -->

### `One test database with its raw client`

Where `createTestDb` and `createEmptyDb` get their database: PGlite, or Postgres when this project provided one.

### `async function openDatabase`

From the template (every migration applied) or empty.

### `const target = postgresTarget();`

Postgres provided? Then a database of its own there,

### `const database = await newPostgresDatabase`

copied from the template or empty.

### `client: database.client,`

The raw client over its pool.

### `drizzle: (logger?: Logger): Db => drizzlePg`

Drizzle over node-postgres, with the app's schema and naming, and the test's logger.

### `migrate: (folder: string) => migratePg`

Runs a folder's migrations, for a migration's own test.

### `close: database.close,`

Ends the pool and drops the database.

### `const pglite = newPglite(`

Otherwise PGlite, loaded from the run's snapshot, or empty.

### `client: pglite as TestClient,`

PGlite's client has `query` and `exec` already.

### `drizzle: (logger?: Logger): Db => drizzle({`

Drizzle over PGlite, with the same schema and naming.

### `migrate: (folder: string) => migrate(drizzle`

The same migrator, over PGlite.

### `close: () => pglite.close(),`

Closes the database in memory.
