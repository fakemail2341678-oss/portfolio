# Tests in Vitest: over HTTP, fuzzing, the standard, stories

Notes for the module "Tests in Vitest", its last four lessons: the `api`, `fuzz` and `stories` projects in `vitest.config.ts`, the api suite's setup and contract (`tests/setup/api.ts`, `tests/utils/api-contract.ts`, `tests/api/functions-http.test.ts`), the fuzz suite (`tests/server/functions-fuzz.test.ts`), the standard's tests (`tests/unit/standard/`) and Storybook's swaps and stories (`.storybook/`, `test-crud.stories.tsx`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## vitest.config.ts#api
<!-- lines: all -->

### `the HTTP contract of every server function and route`

Every server function and server route, called over HTTP against the production build the end-to-end harness serves. Not in `pnpm test`: it needs that server running.

### `extends: true,`

The root config, for the `@/` aliases: the tests import the app's error codes and headers.

### `test: {`

Not `nodeTests`: these tests mock nothing, stub no variable, and wait on a server, not on jsdom.

### `name: "api",` to `environment:`

Every file under `tests/api`, in Node.

### `globalSetup: ["tests/setup/api.ts"],`

Once before the run: checks the harness, signs the callers in, reads the build.

### `Each file's checks call the server one after another`

Two minutes a test: one test calls every function of a file, several times each. The files run side by side, at most four tests at once.

### `sequence: { groupOrder: 4 },`

A group of its own.

## tests/setup/api.ts
<!-- lines: all -->

### `import { readdirSync, readFileSync }`

Files and paths, to read the build.

### `import type { TestProject }`

The project to provide to.

### `import { buildCache }`

The harness's own config: its addresses, its users, and the hash of the source a build was made from.

### `Global setup of the`

What runs before the first file: the harness must be up and serving this source, then the callers sign in.

### `declare module "vitest"`

What the files can `inject`:

### `header of each caller`

a cookie per caller: an admin, a member with no role, a guest,

### `The ids of the server functions`

and the id of every server function the build serves.

### `const fail = (message: string)`

A setup failure, marked as this suite's.

### `header a sign-in's answer sets`

The `cookie` header a browser would send next: each `set-cookie` cut to its name and value.

### `Signs in through Better Auth`

A sign-in as a browser does it.

### `async function signIn(`

The path tells which: email and password, or a guest.

### `const response = await fetch(new URL(path`

A JSON POST with the site's own `Origin`, which Better Auth requires.

### `if (!response.ok) fail(`

A refused sign-in stops the run with the server's answer.

### `const cookie = cookieOf(response);`

No cookie stops it too; otherwise the cookie is the caller.

### `The function ids in the built resolver`

Start's build lists the functions it serves in one file, by id.

### `function builtIds()`

Reads that list.

### `const dir = join(".output"`

The built server's folder.

### `const resolver = readdirSync(dir)`

The resolver's file; none means the build is missing.

### `return [...readFileSync(`

Every 64-character hex id in it.

### `Checks the harness, signs the callers in`

The setup itself.

### `export default async function setup`

What Vitest runs once.

### `const run = await fetch(`

Asks the harness which build it serves; no answer within three seconds stops the run with how to start one.

### `E2E_SKIP_BUILD=1 takes whatever`

A harness serving a build of older source is refused: the suite would test code that isn't there any more.

### `/e2e/reset-rate-limits`

The rate limits emptied, so the sign-ins below aren't refused after an earlier run.

### `const password = E2E.password;`

The harness's users share one password.

### `project.provide("apiCookies"`

The three callers signed in, their cookies given to every file.

### `project.provide("serverFnIds"`

And the ids the build serves.

## tests/utils/api-contract.ts
<!-- lines: all -->

### `import { STATIC_SECURITY_HEADERS }`

The headers every answer must carry, from the app's own list, and the harness's address.

### `What every answer of the server owes`

The checks the suites over functions and routes share: the headers, a request id, and nothing of the server's insides.

### `A request to the harness's production server`

`apiFetch`: a request to the harness. A redirect is returned, not followed, so a test sees it; after 30 seconds it gives up.

### `A request id, as`

A request id is a UUID.

### `What is wrong with an answer's headers`

A list of problems, empty when there are none.

### `export function headerProblems`

For any answer.

### `const problems = Object.entries`

Each security header missing or different from its value.

### `if (!REQUEST_ID.test(`

And a missing request id.

### `Signs of the server's insides in a body`

What a body must never show.

### `const LEAKS:`

Each with its name for the report.

### `["a stack frame"`

A line of a stack trace: a function and a file path with its line and column.

### `["a stack field"`

A `stack` key in JSON.

### `["SQL"`

A statement Drizzle writes, with its quoted names.

### `"a Postgres error",`

A message only Postgres writes.

### `What of the server's insides a body shows`

The names of the leaks a body shows.

## tests/api/functions-http.test.ts#every
<!-- lines: all -->

### `const functions = allDeclaredFunctions();`

Every server function, read from the source of `src/functions`: its file, name, method, guards, and whether it validates.

### `const ran = { functions: 0`

How many checks of each kind ran, for the last test.

### `const byFile = new Map`

The functions grouped by file: one test per file.

### `describe("every server function over HTTP"`

The suite.

### `it("finds every function the source writes`

First, that nothing is missed.

### `const written = functionFiles()`

The `createServerFn(` calls written in the source, counted as text.

### `expect(functions.length).toBeGreaterThan(0);`

Some were found, and as many as are written: the reader missed none.

### `expect(functions.filter(`

And the build serves every one, by the id it hashes.

### `for (const [file, fns] of byFile)`

One test per file of functions,

### `it.concurrent(`

run side by side with the other files.

### `const problems: string[] = [];`

Every problem of the file, collected, so one run names them all.

### `const note = (fn: DeclaredFunction`

Counts the check, and keeps its problem and the answer's wire problems: headers and leaks, on every answer.

### `for (const fn of fns) {`

Each function of the file.

### `const other = fn.method === "GET"`

The method it doesn't take.

### `const wrong = await call(fn, { method: other });`

Called with it, it must answer 405 and say which it takes in `Allow`.

### `for (const [label, headers] of [`

Three calls the CSRF check must refuse: no same-site signal at all, a browser saying it is another site, another origin.

### `const answer = await call(fn, { headers, cookie: cookies.admin });`

Each as the admin, and each must be 403.

### `const first = fn.guards[0]`

The function's first guard decides which refusals to expect.

### `if (refusesAnonymous(first))`

Signed out: `UNAUTHORIZED`, in the envelope with its status and the request id.

### `if (ACCOUNT_GUARDS.test(first))`

A guard that needs an account refuses a guest the same way.

### `if (refusesNoRole(first))`

A permission guard refuses a member with no role: `FORBIDDEN`.

### `if (fn.validated) {`

A validated function, called as the admin with input no schema takes,

### `for (const data of BAD_INPUTS.slice(1))`

a number, then an unknown key, then a list, until one is refused,

### `const fields = Object.keys(`

must answer `VALIDATION`

### `const problem = envelopeProblem(answer, "VALIDATION");`

with its field errors.

### `expect(problems).toEqual([]);`

One assertion for the file, with every problem listed.

### `Runs last: every function was called`

Last, that every function was called and each kind of check ran at least once: a check that never ran proves nothing.

## vitest.config.ts#fuzz
<!-- lines: all -->

### `every server function's handler run with inputs made`

The fuzz suite, a server test that runs on its own: minutes, not seconds.

### `extends: true,` to `...WASM_POOL,`

The shared options, in child processes: it runs PGlite.

### `name: "fuzz",` to `include:`

One file.

### `environment: "node",` to `setupFiles:`

Node, and the environment only: it renders nothing.

### `globalSetup: ["tests/setup/pglite.ts"],`

The same migrated snapshot as the server project.

### `sequence: { groupOrder: 5 },`

No `maxWorkers`: one file, one worker.

## tests/server/functions-fuzz.test.ts#mocks
<!-- lines: all -->

### `const SEED = Number(`

The seed that decides every input: the one given, 39 on CI, a random one elsewhere.

### `const RUNS = Number(`

Twelve inputs per function unless `FUZZ_RUNS` says otherwise.

### `A call that takes longer than this hangs`

Ten seconds per call.

### `const getServerSession = vi.hoisted(`

The session, made a spy before the mocks run.

### `vi.mock("@/server/auth/session"`

The session module swapped: the session is whatever the test says, and the cookie handling does nothing.

### `vi.mock("@/server/db/client"`

The app's database client swapped for a test database: every service the functions call writes to PGlite.

### `The schema each validator was made from`

A key the wrapped validator carries its schema under.

### `type Validator =`

A validator, with its schema when it has one.

### `vi.mock("@/functions/_lib/validator"`

The validator module wrapped:

### `importOriginal<typeof import("@/functions`

the real `zodInput`,

### `zodInput: (schema: z.ZodType)`

with its schema attached, so the inputs can be made from it.

### `vi.mock("@tanstack/react-start"`

Start itself, wrapped.

### `type Builder = {`

The three steps of `createServerFn`'s builder this file uses.

### `Start's builder, with the handler handed over`

A builder that wraps Start's, step by step.

### `const compiled = (builder: Builder`

It passes each step on, remembering the validator.

### `middleware: (list) => compiled(`

The middleware, unchanged.

### `validator: (next) => compiled(`

The validator, kept.

### `handler: (fn) => Object.assign(`

The handler given twice: as the client's and as the server body, as the compiled build does. The result keeps the validator for the test. The rest of Start is the real one.

### `createServerFn: (...args`

Every `createServerFn` in the app now builds through the wrapper.

### `No call leaves the machine`

`fetch` fails for the whole run.

## tests/server/functions-fuzz.test.ts#finding
<!-- lines: all -->

### `Why an outcome breaks the contract`

The rule every answer is held to.

### `const finding = (`

A reason, or null when the answer is fine.

### `if (answer === undefined) return null;`

A result is fine.

### `if (!isAppError(answer)) {`

Something that isn't an `AppError`:

### `Router control flow`

a redirect or a not-found is fine too; anything else left the envelope.

### `if (answer.code === "INTERNAL"`

An `AppError` is a refusal, unless it is `INTERNAL` (a crash) or `TIMEOUT` (a hang): those are findings, reported with what was thrown.

### `Whether something wrote onto`

A `__proto__` key that reached `Object.prototype` shows here, on every object.

## tests/server/functions-fuzz.test.ts#every
<!-- lines: all -->

### `const files = functionFiles();`

Every file of `src/functions`.

### `const ran = { functions: 0, calls: 0`

How many functions and calls ran, and how each ended.

### `fuzzing every server function (seed`

The seed and the runs in the title, so a failure says how to replay it.

### `const written = files.reduce(`

The functions the source writes, counted as text.

### `afterAll(() => {`

`fetch` back when the suite ends.

### `for (const file of files) {`

One test per file.

### `it(functionsPath(file)`

Ten minutes for a file: each of its functions is called many times.

### `getServerSession.mockResolvedValue(ADMIN);`

Every call is the admin's, with every permission: the guards let the inputs through to the services.

### `vi.spyOn(console, "info")`

The server's logs, silenced.

### `const module = (await import(`

The functions file, imported after the mocks: its builders are the wrapped ones.

### `const problems: string[] = [];`

The file's findings.

### `for (const { name, method } of declaredFunctions(`

Each function the file declares, read from its source.

### `const fn = module[name];`

The export must be a server function the wrapper built.

### `ran.functions += 1;`

Counted.

### `const result = await fc.check(`

`fast-check` runs a property over the inputs and reports the first that fails, made as small as it can.

### `fc.asyncProperty(inputArbitrary(`

The inputs: made from the function's schema, with hostile values mixed in.

### `const outcome = await call(fn, input, method);`

The function called with one input, as Start would.

### `const code =`

How it ended: answered, a refusal's code, or the router's control flow.

### `if (code !== "answered")`

Counted by kind.

### `const meant =`

A function listed as meant to crash may.

### `const why = (meant ? null`

Otherwise a finding, or a polluted prototype, fails the property with its reason.

### `{ seed: SEED, numRuns: RUNS`

This run's seed and number of inputs; the first finding ends the function's run.

### `if (result.failed) {`

The finding and the input that caused it, long strings cut short, kept for the report.

### `expect(problems,`

One assertion per file, with the command that replays it.

### `Runs last: every`

Last, the totals:

### `What the calls answered`

printed, to see how many inputs got past the validators;

### `expect(ran.functions).toBe(written);`

every function written was fuzzed, each called at least once, and not every call was refused: a suite whose every input bounced off the validator would test nothing.

## tests/unit/standard/standard.test.ts
<!-- lines: all -->

### `import { describe, expect, it } from "vitest";`

Vitest's API.

### `import { RULES }`

The standard's rules, from `scripts/standard/`.

### `import { diskTree }`

The repository read from disk, as the rules read it.

### `The standard (docs/guides/conventions.md`

Every rule, on the whole tree: any deviation fails, with its file, line and what to do.

### `is the same check from the command line`

The same rules run outside Vitest.

### `describe("the standard", () => {`

One test per rule.

### `const tree = diskTree();`

The repository, read once.

### `it.each(RULES.map(`

Each rule a test named by its id, so the report says which rule broke.

### `const found = rule`

The rule's deviations, each a line: the file, the line number when there is one, and what to do.

### `expect(found.length > 0`

None: an empty string. Otherwise the rule's text and every deviation, as the failure.

## tests/unit/standard/rules.test.ts#rules
<!-- lines: all -->

### `Deviations counted by key`

How the fixture writes what a rule must find: a count per file.

### `const countsOf =`

The rule's deviations counted the same way.

### `The standard's rules, tested on a tree`

The rules' own tests, on the fixture.

### `describe("the standard's rules"`

The fixture, as a tree in memory.

### `const tree = memoryTree(FIXTURE);`

`memoryTree` gives the rules the same interface as the disk.

### `finds its deviations, and only those`

Each rule finds exactly what `EXPECTED` says: no fewer (it works), no more (it doesn't flag what is fine).

### `it("every rule has a deviation in the fixture"`

Every rule has its entry in `EXPECTED`, and no entry names a rule that doesn't exist.

### `it("a feature in the standard's shape has no deviation"`

The conforming feature: no rule may flag any of its files.

### `it("every deviation says what to do"`

Every message is more than a word or two: it says what to change.

### `it("rule ids are unique"`

No two rules share an id.

## tests/unit/standard/generator-test-crud.test.ts
<!-- lines: all -->

### `import { existsSync, readFileSync }`

Files, and Vitest's API.

### `import { featureNames, renderTemplates }`

The generator's own renderer: the templates as `pnpm new:feature` writes them.

### `import { unmatchedLines }`

The comparison: the lines of one file not found, in order, in another.

### `import known from`

The lines that may differ, each file with its reason.

### `and Test CRUD are the same code`

What this checks: the generator, run as `test-crud`, writes Test CRUD's code, line for line, except what is listed with its reason. A line that drifts on either side fails; a listed line that matches again must leave the list.

### `const files = renderTemplates(`

The templates rendered in memory for the name "test-crud", with public pages, as Test CRUD has.

### `are /dev's reference pages, not the generated`

Where Test CRUD keeps its public routes: under `/dev`, not at the feature's own address.

### `Rendered files with no counterpart`

Files compared with nothing, each with why.

### `const NOT_COMPARED:`

The public pages, which Test CRUD draws its own way, and test data, which differs on purpose.

### `const KNOWN:`

The JSON, typed.

### `describe("the generator's output`

Three checks.

### `it("renders every file Test CRUD has a counterpart for"`

Every rendered file has its Test CRUD file,

### `const missing = files`

the missing ones listed,

### `expect(missing).toEqual([]);`

and every entry of `NOT_COMPARED` is a file the generator renders.

### `it.each(files.filter(`

Then each rendered file, one test each, named by its path:

### `const left = unmatchedLines(`

the rendered lines not in Test CRUD's file, in order, must be exactly the listed ones.

### `it("lists only rendered files, each with its reason"`

And the list itself stays honest: every entry a rendered file, with a reason and at least one line.

## vitest.config.ts#stories
<!-- lines: all -->

### `every story renders in a real browser`

Every story a test, in Chrome, twice: English and light, then Nepali and dark. One project with two browser instances shares one Vite server and one dependency optimization.

### `addon-vitest applies the preview`

The preview's decorators and parameters come with each story, as Storybook applies them.

### `plugins: [storybookTest(`

Storybook's plugin turns each story into a test; Tailwind builds the styles.

### `resolve: { alias: storybookAliases },`

The swaps: server functions and the auth client replaced by stand-ins.

### `Pre-bundled: found mid-run`

Libraries loaded on demand, bundled before the first story, so Vite never reloads the page under a running one.

### `define: storybookDefines,`

The public environment a story sees.

### `name: "stories",`

Its name for `--project`.

### `Rendering in a real browser`

Thirty seconds a story: a real browser, the rich-text editor, and axe.

### `maxWorkers: workersFor("storybook"),`

A browser page holds about a gigabyte, so few workers.

### `browser: {`

Vitest's browser mode, without a window.

### `The installed Chrome`

The machine's Chrome, through Playwright: nothing to download.

### `runs each instance in a process of its own`

`pnpm test:storybook` runs the two instances one after the other, so the first one's pages are closed before the second starts.

### `{ browser: "chromium", name: "storybook" },`

The first pass: English, light.

### `The variant is set by a setup file`

The second: its setup file marks the pass, and the preview renders every story in Nepali and dark.

## .storybook/aliases.ts
<!-- lines: all -->

### `import path from "node:path";`

Paths, the folder of this file, and Vite's alias type.

### `import { zodAlias }`

The app's own alias for Zod, in its jitless form.

### `const here =`

This folder.

### `Module swaps for Storybook`

Whole modules replaced, not spied on: the server's code never reaches the browser bundle.

### `export const storybookAliases`

The swaps, used by Storybook and by the `stories` project.

### `mocks/functions/$1`

Every `@/functions/<file>` import becomes `.storybook/mocks/functions/<file>`.

### `mocks/auth-client.ts`

The auth client becomes a stand-in that signs in no one.

### `zodAlias,`

Zod without `eval`, as everywhere.

### `Public env for stories.`

The public variables a story sees; no analytics or error service key.

## .storybook/mocks/functions/test-crud.ts
<!-- lines: all -->

### `import { fn } from "storybook/test";`

`fn` makes a spy: it answers what it is given and records every call.

### `import type { TestCrudDetail`

The feature's real types, so a stand-in answers what the real function would; and the sample rows.

### `Stand-ins for src/functions/test-crud.ts`

One export for each of the real file's, with the same name.

### `export const listTestCrud = fn(`

A page of the sample rows. `mockName` names the spy in Storybook's actions panel.

### `export const listTestCrudTags`

The tags the filter offers.

### `export const isTestCrudSlugFree`

Every slug is free except "taken", so a story can show the error.

### `export const getTestCrud`

One item's detail.

### `export const createTestCrud`

A create answers the sample item; a story checks what was sent.

### `export const updateTestCrud`

The same for a save.

### `export const setTestCrudStatus`

Publish and unpublish answer the first row.

### `export const deleteTestCrud`

A delete answers how many were deleted.

## .storybook/variant.ts
<!-- lines: all -->

### `Which pass of the story tests`

The second instance's setup file sets a global before any story renders; elsewhere it isn't set.

### `A global, not a`

Not a build constant: both instances share one Vite server and the same compiled modules.

### `export type StoryVariant`

The one variant there is.

### `declare global {`

The global, typed.

### `export const storyVariant`

What the preview, and a story that must know its pass, call.

## .storybook/variant-dark-ne.ts
<!-- lines: all -->

### `Setup file of the Vitest instance`

The second instance's setup file.

### `globalThis.__STORY_VARIANT__ = "dark-ne";`

Its one line: every story again, in Nepali and dark.

## src/features/test-crud/components/test-crud.stories.tsx#meta
<!-- lines: all -->

### `const meta = {`

The file's stories: their title in Storybook's sidebar, and the component a story renders when it has no `render` of its own.

### `export default meta;`

Storybook reads the default export.

### `type Story = StoryObj`

Each story's type, checked against the component's props.

## src/features/test-crud/components/test-crud.stories.tsx#form
<!-- lines: all -->

### `Empty submit: every required field`

A story is named for what it shows, and its comment says what its `play` checks.

### `export const NewItemValidation`

The form at `/admin/test-crud/new`, signed in as the sample admin. `play` runs after the first render, with the canvas and a user event: here it presses Create on an empty form.

### `const summary = await canvas.findByTestId`

The summary of the errors appears,

### `await expect(summary).toHaveFocus();`

and takes the focus, so a screen reader reads it;

### `toHaveAttribute(`

the title field is marked invalid;

### `await expect(createTestCrud).not.toHaveBeenCalled();`

and nothing was sent: the stand-in recorded no call.

### `Fill the form like an admin`

The happy path, through the form.

### `export const CreatesItem`

The same route and session. The play fills every field as a user would.

### `"Momo Kitchen Deluxe");`

A title typed;

### `toHaveValue("momo-kitchen-deluxe")`

the slug follows it;

### `"Dumplings.");`

a summary;

### `m.test_crud_status_published()`

the status picked;

### `const price = canvas.getByLabelText`

the price cleared and typed;

### `"food{Enter}"`

a tag added with Enter; then Create.

### `One JSON request`

The stand-in received one call with every field as typed and no images, within three seconds: the slug's check on the server runs first, after its pause.
