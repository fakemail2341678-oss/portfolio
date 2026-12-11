# A request, end to end

Notes for the module "A request, end to end": the files a page load and a save pass through, outside Test CRUD's own folders. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/server.ts
<!-- lines: all -->

### `Custom server entry (TanStack Start)`

TanStack Start would make a server entry of its own; this file replaces it, to wrap every request before Start sees it. The comment says why the original request, not a rewritten one, is passed on: the router removes `/ne` itself.

### `// Sentry first`

Imports run in order, so the error tracker starts before any other module and sees everything after it. The rest are small pieces of the request's plumbing, each in `src/server/http/`.

### `// Used for /_serverFn/*`

A server function's address carries no locale, so the browser sends it in a header and this strategy reads it. `toLocale` refuses anything that is not English or Nepali.

### `export default createServerEntry(`

The entry is one `fetch` function, wrapped so Sentry traces each request. It is a pass-through when Sentry has no DSN.

### `// One scope per request`

What the scope holds: the request's id (sent back as `x-request-id` and put on every log line), its user and locale, and its time, reported in `Server-Timing`.

### `return runInRequestScope(`

Everything below runs inside that scope, so any code on the server can read the request's id and locale without being passed them.

### `collapseLeadingSlashes(request) ??`

Three early answers, each `null` when it doesn't apply: `//evil.com`-style addresses are redirected to their one-slash form, a page address in another form (`/work/`, `/ne`) gets one permanent redirect to the form its canonical names (`/work`, `/ne/`), and a server-function call without an id is refused.

### `runWithErrorStatus(() =>`

A page that fails with an `AppError` answers with that error's status (403 for FORBIDDEN, 404 for NOT_FOUND) instead of 500.

### `paraglideMiddleware(request`

Paraglide reads the locale from the address (or the header above) and keeps it for this request, so `getLocale()` is right everywhere during the render. Then Start's own handler takes over, and a page it answers says its language in a `Content-Language` header too (`withContentLanguage`).

## src/start.ts
<!-- lines: all -->

### `import { createStart }`

Start's instance is configured here: the middleware every request and every server function passes, and how errors cross the wire.

### `export const startInstance`

`createStart` returns the configuration Start reads when it boots.

### `// Runs for every request`

Request middleware runs for every request, a page or a server function: Sentry, the security headers (with a fresh nonce for the Content Security Policy on each request) and the check that a server-function call came from this site.

### `// Order matters`

Function middleware runs around every server function, before its own guards: the locale first, then the redirect to the login page when a session ended (in the browser), then the step that logs the call and turns any thrown error into an `AppError`.

### `serializationAdapters`

An `AppError` thrown on the server arrives in the browser as an `AppError` again, with its code and field errors, not as a plain `Error`.

## src/routes/_admin.tsx#guard
<!-- lines: all -->

### `createFileRoute("/_admin")`

`_admin` is a pathless layout: the underscore means it adds nothing to the address, only a wrapper around every page under `/admin`.

### `beforeLoad: async`

`beforeLoad` runs before any child route loads, on the server for the first request and in the browser after that. `cause` says why: entering the route, staying on it, or a preload.

### `const known = context.session`

Moving between admin pages reuses the session the root route already loaded, without another round trip. That is safe because every admin server function checks permissions again on every call.

### `try {`

Entering the admin asks the server who the user is and what they may do. `getAdminAccess` reads it from the database, never from the browser.

### `catch (error)`

The three ways in can fail differently.

### `UNAUTHORIZED`

Signed out: off to the login page, with this page as the place to come back to.

### `// AUTH_REQUIRE_ADMIN_2FA`

An admin who must turn on two-factor first goes to the account page's section for it.

### `// Serve the FORBIDDEN page`

Anyone else gets the error page, with a real 403 status during the server render, so the page and the status agree.

## src/lib/crud/route.ts#list-loader
<!-- lines: all -->

### `// tableListInput`

The URL's search becomes the list function's input. The URL may leave out the page size; then the size this user last chose for this table (kept in their preferences) fills it in.

### `await Promise.all`

The list and anything else the page needs (`also`, the tag filter's options for Test CRUD) load side by side, not one after the other.

## src/lib/query.ts#load-list
<!-- lines: all -->

### `if (cause === "stay")`

Staying on the page means a filter, the sort or the page number changed. The load only starts: the navigation finishes at once, the filter controls keep their focus, and the old rows stay on screen, marked busy, until the new ones arrive.

### `return ensureQuery(queryClient, options)`

Entering the page (or the server's render) waits for the data, so the page is complete when it shows.

## src/lib/query.ts#ensure
<!-- lines: all -->

### `export const ensureQuery`

Every loader reads through this one function, with the same options the component reads with `useSuspenseQuery`, so the two always find the same cache entry.

### `staleTime: "static"`

Cached data is returned as it is, fresh or stale; only a missing entry is fetched and awaited. The component's `useSuspenseQuery` refreshes stale data in the background after the page shows.

## src/functions/test-crud.ts#functions
<!-- lines: all -->

### `export const listTestCrud`

A server function: a `GET`, because it only reads. Start finds this literal chain when it builds and replaces it in the browser with a call over HTTP.

### `.middleware([`

The guards, in order: refuse anyone without `test-crud:read`, then build the services. A refused call builds nothing.

### `.validator(`

The input is parsed with the list's own schema, the one the route parsed the URL with.

### `.handler(`

One call into the service, nothing else. The return type is written out, so the service can't change what the browser gets without the compiler noticing.

## src/middleware/auth.ts#permission
<!-- lines: all -->

### `export const requirePermission`

A function that makes a middleware for the permissions it is given; one call names them all.

### `createMiddleware({ type: "function" })`

Function middleware: it runs around a server function, on the server.

### `.middleware([requireUser])`

It needs a signed-in user first. `requireUser` refuses an anonymous call or a guest with UNAUTHORIZED and adds the user's permissions to the context.

### `.server(async`

The check runs only on the server; nothing in the browser can skip it.

### `if (!hasAll(`

A user missing any of the permissions is refused with FORBIDDEN, and the refusal is logged with what was missing.

### `return next();`

Allowed: the next middleware runs.

## src/middleware/services.ts#services
<!-- lines: all -->

### `export const withServices`

The middleware that hands a service what it works with, after the guards have passed.

### `.middleware([requireUser])`

It builds the actor from the signed-in user, so it needs one too.

### `.server(async`

Server only, like every guard.

### `const { servicesFor }`

The server modules load inside the middleware, so this file can reach the browser (through the server-function modules) without pulling any server code with it.

### `return next({ context: servicesFor(context) })`

The handler's `context` now holds `db`, `actor` and `imageStore`, and the handler passes it to the service whole.

## src/functions/_lib/validator.ts
<!-- lines: all -->

### `import type { z } from "zod"`

Only Zod's types are needed here, and the errors the app throws.

### `Wraps a Zod schema`

Why this wrapper: Start could run a Zod schema itself, but it would throw a plain error with the issues as text. The app wants a VALIDATION error with an error per field, which a form can show on its fields.

### `export const zodInput`

It returns an object with a `parse` function, the shape Start accepts as a validator.

### `parse: (input`

The input type is the schema's input and the result is its output, so the handler gets the parsed, defaulted values.

### `const result = schema.safeParse(input)`

`safeParse` never throws; it returns the data or the issues.

### `if (!result.success)`

Invalid input: an `AppError` with the code VALIDATION and the issues by field name.

### `return result.data`

Valid input, as the schema shaped it.

## src/server/test-crud/service.ts#list
<!-- lines: all -->

### `export const list`

The service takes the call's services first and the input second, as every service does. It adds one thing to the repository's read: `accessOf(actor)`, which works out for each row whether this actor may edit or delete it.

## src/server/test-crud/repository.ts#list
<!-- lines: all -->

### `export function listTestCrud(`

A repository function takes the database first. It never sees the actor, only what the service worked out from it (`access`).

### `return listPage(db, testCrud, {`

The list helper does the paging and sorting; the repository says which table, which rows and how to map them.

### `where: allOf(`

`allOf` joins the conditions with AND and skips each one that is `undefined`, so a filter the URL doesn't set adds nothing to the SQL.

### `input.status === "all"`

The status filter: "all" means no condition.

### `textSearch(input.q`

The search box: each word must appear in the title, the slug or the summary. Trigram indexes on those three columns keep it fast.

### `overlapsAny(`

The tags filter: items that have any of the chosen tags (`&&` on the array column).

### `numberRange(`

The price range; either end may be missing.

### `dateRange(`

The published date range, as whole days in the app's time zone.

### `input.hasImage === undefined`

With or without images: a subquery on the attachments table, or its negation.

### `sort: {`

The sorts the URL may ask for, each a column, and the one used when it asks for none.

### `map: (rows) => withImages`

The page's rows become items in one go: their images are read in one query for the whole page, not one per row.

## src/server/db/crud.ts#list-page
<!-- lines: all -->

### `export async function listPage<`

One helper for every single-table list: `T` is the table, `Field` the names of its sorts, `Item` what a row becomes.

### `input: { page: number`

The list contract's input: which page, how many rows, which sort.

### `where: SQL | undefined;`

The conditions the repository built; `undefined` means every row.

### `sort: { columns: Readonly`

The columns each sort name orders by, and the fallback. `NoInfer` makes TypeScript check the fallback against the columns instead of widening the type.

### `map: (rows: RowOf<T>[])`

Rows to items, for the whole page at once.

### `const order = orderBySort(`

`-title` becomes `title DESC`. The id breaks ties, so a page never shows a row twice or skips one when two rows sort alike.

### `const page = await paginate(`

`paginate` counts first, clamps the page number to the last page, then reads that page.

### `count: () => countRows`

The total, for the pagination and the "N items" line.

### `rows: ({ limit, offset })`

The page's rows: the same conditions, in order, `LIMIT` and `OFFSET`.

### `(row) => row,`

Rows pass through as they are here; the mapping to items happens below, once.

### `return { ...page, items`

The page (its number, size and total) with the items in place of the rows.

## src/features/test-crud/components/test-crud-form.tsx#form
<!-- lines: all -->

### `const crud = useCrudForm({`

Everything around the form that isn't a field: saving, field errors from the server, the stale check, the unsaved-changes guard. `item` is the item being edited, or `undefined` for a new one.

### `toInput: toTestCrudInput`

Form values become the server's input: the image previews the editor shows are dropped.

### `create: testCrudMutations.create()`

The two saves, from the feature's `queries.ts`. Which one runs depends on `item`.

### `invalidate: [testCrudKeys.all]`

After a save, every Test CRUD query is read again: the lists, the tag options, the item.

### `reload: item &&`

What the stale notice's Reload reads again: the item, as someone else saved it.

### `onSaved: close`

After the save: back to the list, or the dialog closes.

### `// The save shows in the list at once`

The optimistic part (decision 0304): what to change in the list's collection before the server answers.

### `create: (input, values) => insertRows`

A new row, built from what the user typed with the id the hook made, owned by the user.

### `update: (input, values) =>`

An edit changes the row in place; `close` shuts the form at once, without waiting for the answer.

### `const form = useAppForm`

The form itself: its default values and validation from `testCrudFormOptions`, its submit and a refused save's values from the hook.

## src/features/test-crud/queries.ts#writes
<!-- lines: all -->

### `export const testCrudMutations`

The feature's writes, one function each, so a component calls `testCrudMutations.create()` and gets fresh options.

### `create: () =>`

`mutationOptions` only types the options; it calls nothing.

### `mutationKey:`

The key starts with the feature's, so `useMutationState` can find every Test CRUD write in flight.

### `mutationFn:`

The server function, called with its input under `data`, as every server function is.

## src/functions/test-crud.ts#create
<!-- lines: all -->

### `export const createTestCrud`

A write is a `POST`.

### `.middleware(`

Only users with `test-crud:create` get past the first guard.

### `.validator(`

The create schema: the shared input plus the id the browser made.

### `.handler(`

One call into the service's `create`.

## src/server/test-crud/service.ts#create
<!-- lines: all -->

### `export async function create(`

The services first, the parsed input second, the item as the browser will show it as the result.

### `assertMayPublish(actor, "draft"`

A rule only the service knows: creating an item as published is publishing it, which takes `test-crud:publish`. Checked before anything is written.

### `const { item, repeat } = await withAudit`

The write and its audit row in one transaction.

### `const created = await repo.createTestCrud`

The repository inserts the row and links its images, inside the transaction (`tx`).

### `if (!created.repeat) {`

A repeat of a save that already landed records nothing a second time.

### `return created;`

What the transaction returns, `withAudit` returns once it has committed.

### `if (!repeat) await captureServerEvent`

The analytics event goes after the commit: nothing outside the database happens inside a transaction, which may run again.

### `return item;`

The item, with what this actor may do to it.

## src/server/db/crud.ts#audit
<!-- lines: all -->

### `export function withAudit<T>(`

The one way a change is written with its record.

### `change: (tx: Tx, audit:`

The caller gets the transaction and an `audit` function to report what it changed.

### `return inTransaction(db, async (tx) => {`

`inTransaction` is the one way to open a transaction. If the database cancels it in a race, it runs the work again, which is why the work touches only the database.

### `const entries: AuditEntry[] = []`

The reports are collected while the change runs.

### `const result = await change(tx`

The feature's change.

### `await recordAudit(tx, actor, entries)`

Then its audit rows, in the same transaction: both commit, or neither.

### `return result;`

The change's result goes back to the service.

## src/server/db/crud.ts#insert-once
<!-- lines: all -->

### `export async function insertOnce<`

An insert that can be sent twice. `isOwn` says whether a row already there is this caller's; `what` names the record in errors.

### `const id = (values as`

The id the client made, if it sent one.

### `const insert = db.insert(`

The insert, not yet run.

### `const [row] = (await (id === undefined`

Without an id, a plain insert. With one, `ON CONFLICT DO NOTHING` on the primary key: a second send inserts nothing and returns no row.

### `if (row) return { row, repeat: false }`

Inserted: the first send.

### `const [existing] = (await db`

Nothing inserted: read the row that has this id.

### `if (!existing) throw internalError`

A conflict with no row behind it can't happen; if it does, it's a bug, not the user's fault.

### `if (!isOwn(existing))`

Someone else's row has this id: a CONFLICT, never their row.

### `return { row: existing, repeat: true }`

The caller's own first send: return its row and say it's a repeat.
