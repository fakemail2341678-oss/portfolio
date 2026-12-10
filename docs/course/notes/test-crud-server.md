# Test CRUD's server side, line by line

Notes for the module "Test CRUD, line by line": the constants, the table, the schemas, the repository, the service and the server functions, each shown whole. Each `###` is the line a note starts at, found by its text, never by its number.

## src/features/test-crud/constants.ts
<!-- lines: all -->

### `// No imports on purpose`

Drizzle's command-line tool loads the table's file to generate migrations, and it knows neither the app's `@/` paths nor its messages. A file the table imports must import nothing, so the values both sides need live here.

### `export const TEST_CRUD_STATUSES`

The statuses an item can have. `as const` keeps them as the exact strings `"draft"` and `"published"`, not just `string[]`, so the database enum, the Zod schema and the filter can all be built from this one list.

### `export type TestCrudStatus`

The type `"draft" | "published"`, read off the list: indexing a tuple type with `number` gives the union of its members.

## src/server/db/schema/test-crud.ts
<!-- lines: all -->

### `import { sql } from "drizzle-orm"`

Drizzle's column builders for Postgres, and `sql` for the one default written in SQL.

### `import { TEST_CRUD_STATUSES }`

The statuses, by a relative path: drizzle-kit loads this file without the app's `@/` alias. `user` is the auth table a row's creator points at; `trigramIndex` is the repository's helper for search indexes.

### `export const testCrudStatus`

A Postgres enum type, `test_crud_status`, with the two statuses. The database itself refuses any other value.

### `The reference feature's table`

`pgTable` names the table as Postgres sees it (`test_crud`, snake case) and lists its columns as an object whose keys are the names the code uses (camel case). Drizzle maps one to the other.

### `id: uuid()`

The primary key, a UUID. The database makes one when the insert brings none; an optimistic create brings the one the browser made.

### `slug: text()`

The item's address on the public side. `unique()` makes a constraint (`test_crud_slug_unique`), and the repository maps its violation to an error on the slug field.

### `title: text()`

Required text. Length limits are the input schema's job; the column only refuses `NULL`.

### `summary: text()`

Optional in the form, but never `NULL` here: an empty string is the default, so the code never has to tell "empty" from "missing".

### `Sanitized HTML`

The rich-text body. Only sanitized HTML is ever stored: the repository runs it through `sanitizeRichText` before every write.

### `status: testCrudStatus()`

The enum column; a new item is a draft.

### `NPR, two decimals`

`numeric(12, 2)` stores money exactly, never as a float. `mode: "number"` hands it to the code as a JavaScript number, which is safe at this size.

### `E.164 or null`

An optional phone number in its international form (`+9779812345678`). `NULL` means none.

### `tags: text().array()`

A Postgres text array, empty by default. The default is written in SQL because Drizzle has no builder for an empty typed array.

### `publishedAt: timestamp`

When the item was first published, or `NULL` for a draft. Every timestamp here is `with time zone`: Postgres stores the instant, and nothing depends on the server's clock zone.

### `createdBy: text()`

Who made the item, for the own-records permissions (decision 0444). `set null` keeps the item when its creator's account is deleted.

### `createdAt: timestamp`

Set once, by the database.

### `updatedAt: timestamp`

Set by the database on insert and by Drizzle on every update (`$onUpdate`). It is also the item's version: an edit sends the `updatedAt` it started from, and a different one means someone else saved in between.

### `(table) => [`

The second argument lists the table's indexes, each named, so a migration can find it again.

### `test_crud_status_published_idx`

The public list: published items, newest first.

### `test_crud_updated_idx`

The admin list's default sort.

### `// List filters`

A GIN index answers "has any of these tags" (`&&`) without reading every row; a plain index serves the price range.

### `// The list's search`

Trigram indexes make `ILIKE '%word%'` fast on the three columns the search box reads (decision 0377).

## src/features/test-crud/schema.ts
<!-- lines: all -->

### `import { z } from "zod"`

`"zod"` resolves to `src/lib/zod.ts`, a Zod configured without `eval` (the Content Security Policy forbids it). The rest are the shared helpers this file builds from, most of them field validators from `src/lib/validation.ts`.

### `export * from "./constants"`

Whoever imports the schemas also gets the statuses, from one place.

### `Who may edit and delete which items`

The own-records scopes (decision 0444): for each action, the permission that allows it on every item, and the one that allows it only on the user's own.

### `export const TEST_CRUD_SCOPES = {`

`satisfies RecordScopes` checks the shape without widening the type, so the permission names stay exact strings that the compiler checks against the catalogue.

### `// Create / update: ONE schema`

The heart of the file: the input is written once and imported by the form and by the server functions.

### `Every editable field.`

Images are uploaded before the save, straight from the browser to Cloudinary; the save only sends their ids, in order, with their alt text.

### `export const testCrudInputSchema`

`z.strictObject` refuses any key it doesn't list: a request can't slip in `createdBy` or `id`.

### `title: required({ max: 120 })`

Required text, trimmed, at most 120 characters, with its error message in both languages.

### `slug: slug()`

Lowercase letters, digits and hyphens, the pattern every slug in the repository follows.

### `summary: optionalText`

Optional text, up to 280 characters; empty when left out.

### `Rich-text HTML`

The body is HTML from the rich-text editor, limited in length; the server sanitizes it before storing, whatever the browser sent. The status must be one of the two.

### `price: currency(`

A number of rupees with at most two decimals, from 0 to ten million.

### `phone: phone(`

Optional (an empty string); when given, it must be a valid number for its country, in its international form (`+977…`).

### `tags: tags(`

Up to 10 tags of up to 32 characters, trimmed, without duplicates.

### `images: z.array(attachmentRefSchema)`

Each image is an attachment's id and its alt text, at most the shared maximum per item.

### `export type TestCrudInput =`

The type is read off the schema, so it can't disagree with it. `z.output` is the type after parsing: trimmed, defaulted, transformed.

### `Create: the fields, and the id`

A create may bring the id the browser made (decision 0304), so a repeated send finds the item it already made. `extend` adds fields to a copy of the schema.

### `Update: the same fields plus`

An edit names its item and the version it started from.

### `One image in the form`

In the form an image also carries its preview, the picture the editor shows. `z.custom` accepts it without checking: it never leaves the browser.

### `The admin form: the shared input`

The form's schema is the input with richer images. `z.input` is the type before parsing: what the form's fields hold.

### `Form values -> the server input`

On submit the form's values are parsed and the previews dropped, leaving exactly the server's input.

### `The slug check while typing`

The input of the function that says whether a slug is free: the slug, and the item being edited (whose own slug doesn't count as taken).

### `export const testCrudStatusUpdateSchema`

Publish or unpublish from the list: which item, which status.

### `// DTOs: what crosses the wire`

From here on, what the server sends back. A row leaves only through one of these schemas.

### `const image = z.custom<ImageAsset>()`

Images on the way out are built by the server (their URLs and sizes), so they are trusted as they are.

### `export const testCrudListItemSchema`

A row of the admin list: only what the table shows. Parsing a database row with `z.object` keeps these keys and drops every other column.

### `The cover (first image), or null`

The list shows one image, the first.

### `publishedAt: isoDateTime().nullable()`

Dates leave the server as ISO strings: `isoDateTime` turns a `Date` into one, so the JSON is the same on every machine.

### `What the caller may do to it`

The service's answer for this actor and this row. The list offers Edit and Delete only where these are true; the server checks again when they are used.

### `export type TestCrudListItem`

The row's type, and a page of rows (`Paged`: items, page, page size, total).

### `export const testCrudDetailSchema`

The edit page's item: the list's fields and the rest of the columns, every image included.

### `// Public side (/dev/test-crud)`

The public pages read their own, smaller DTOs: no access flags, no creator, published rows only.

### `export const publicTestCrudCardSchema`

A card on the public list. Its `publishedAt` is never null: only published items reach it.

### `export const publicTestCrudDetailSchema`

The public page of an item. `SafeHtml` is a branded string: only the sanitizer makes one, and only a `SafeHtml` may be rendered as HTML.

## src/server/test-crud/repository.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only"`

This import fails the build if any browser code ever imports the file. The repository holds SQL; it must never reach the client.

### `import { and, eq, inArray`

Drizzle's operators, the feature's schemas and types, and the shared helpers: errors, messages, attachments, the CRUD and list helpers, the tables and the database types.

### `Test CRUD data access`

What the file is: plain functions over a database passed in, so the app passes Neon or a local Postgres and the tests pass PGlite.

### `The attachments' entity type`

Images live in the shared attachments table, tagged with an entity type and id. `WHAT` names the item in error messages.

### `Sortable fields of the admin list`

The sort names the URL may use, mapped to columns. A name not in here can't reach the SQL.

### `export type TestCrudRow`

The row's type as Drizzle reads it, inferred from the table.

### `The rows as DTOs, with their live images`

A helper every read uses. It takes the rows and a function that makes one DTO from a row and its images.

### `const images = new Map`

The images by item id.

### `if (store && rows.length > 0)`

Without an image store (Cloudinary not set up) items simply have no images. Otherwise one query reads the live images of every row at once, and `toImageAsset` builds their URLs.

### `return rows.map((row) => toDto`

Each row becomes its DTO, with its images or an empty list.

### `const listItem =`

A list row: the row, what the actor may do to it (`access(row)`), its cover image, parsed through the list item's schema.

### `The body is sanitized again on the way out`

The detail DTO. The body was sanitized when it was saved; sanitizing it again on the way out protects against rows written by anything else, such as a hand-run SQL update.

### `const one = async <T>(`

One row as its DTO. `findOrThrow` already guarantees the row exists; the check is there for the types.

### `Items with (or without) at least one live image`

A SQL fragment for the "has image" filter: an `EXISTS` subquery on the attachments table, ignoring removed ones.

### `export function listTestCrud(`

The admin list, filter by filter. The lesson "A page, from the address to the HTML" reads it line by line.

### `Every tag in use, alphabetical`

The tag filter's options: every distinct tag, from `unnest` over the array column, sorted, at most 200.

### `export async function getTestCrud(`

One item for its edit page, or a NOT_FOUND error.

### `Who made each of these items`

The creators of the given items, for the service's own-records check.

### `Whether no item but`

The slug check while typing. Saving still relies on the unique constraint; this only warns early.

### `Known save failures become`

Two failures the user can fix: an image that can't be linked, and a slug that is taken, which becomes an error on the slug field. Anything else is a bug and propagates.

### `Published keeps its first publish date`

On publish, `coalesce` keeps the date of the first publish, so unpublishing and publishing again doesn't move the item to the top of the public list.

### `const fields = (input: TestCrudInput)`

The columns a save writes, from the input: the body sanitized, an empty phone stored as `NULL`.

### `type WriteOptions`

What every write needs besides its input: the user, the image store, the access function, and the time (tests pass a fixed one).

### `Whether the item's images are`

Compares images by id and alt text in both languages, for the repeat check below.

### `Creates an item and links its images`

The create. It runs inside the service's transaction (`tx`).

### `export async function createTestCrud(`

It returns the item and whether this was a repeat of a create that had already landed.

### `const { row, repeat } = await insertOnce(`

`insertOnce` inserts, or finds the row a first send made (the previous module's last lesson).

### `...(input.id ? { id: input.id } : {})`

The browser's id when it sent one; otherwise the database makes one. Then the columns from the input.

### `createdBy: options.userId`

The creator, and the publish date when the item is created as published.

### `{ isOwn: (existing)`

A row that already has this id counts as a repeat only if this user created it.

### `if (!repeat) {`

The images are linked only on the first send: they are the user's pending uploads, now attached to this item.

### `, repeat };`

The new item as its detail DTO. Any failure goes through `saveError`, so a taken slug reaches the form as a field error.

### `Updates an item and its images, if it still has`

The edit, with optimistic locking: it writes only if the item still has the version the edit started from.

### `export async function updateTestCrud(`

It returns the item after the save, the item before (for the audit), and the images it no longer uses.

### `const before = await one(`

The item as it was, read in the same transaction.

### `const row = await updateVersioned(`

`updateVersioned` updates the row only where `updatedAt` still equals the version; otherwise it throws a stale CONFLICT and nothing is written.

### `// Sent again after it landed`

The repeat check for an edit: if the version moved only because this very edit already landed, the images match too, and the send counts as a repeat instead of a conflict (decision 0304).

### `const removed = await syncEntityAttachments(`

The item's images become the ones in the input, in order. Those it dropped are marked removed and returned.

### `before, removed };`

The saved item as its DTO; any failure goes through `saveError`.

### `Publish / unpublish from the list`

The list's Publish button. One `UPDATE` both changes the status and locks the row.

### `export async function setTestCrudStatus(`

It returns the item and whether its status changed.

### `const [row] = await tx`

The update runs only where the status differs (`ne`), so setting the status an item already has changes nothing and returns no row.

### `changed: true`

Changed: the updated row as a list item.

### `changed: false`

Unchanged: the item as it is, still as a list item.

### `Deletes rows; their images are marked removed`

Delete one or many by id. Ids that don't exist are ignored.

### `const items = await tx`

`DELETE … RETURNING` gives back the rows it deleted, with what the audit needs.

### `const removed = await removeForEntities(`

Their images are marked removed, and returned so the service can delete the files after the commit.

### `return { items, removed }`

What was deleted, and the files to clean up.

### `// Public queries: ONLY published rows`

The public half. Every function below filters on the status; nothing else in it is trusted.

### `const isPublished = eq(`

The condition, written once.

### `Published rows always have a date`

A public card. A published row always has its date, but a row edited by hand might not, so the update time stands in.

### `Newest first: a fixed order`

The public list: published items only, searched in the title and the summary, always newest first.

### `A published item by slug, or null`

The public page of an item. A draft and a missing slug both return `null`, so the public can't tell a draft exists.

### `const [row] = await db`

The row with this slug, only if it is published.

### `if (!row) return null`

Nothing to show.

### `return one(db, store, row, (item, images) =>`

The public DTO, with its images and a sanitized body.

## src/server/test-crud/service.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only"`

Server-only, like the repository.

### `import { canGrant }`

The feature's types and scopes, the shared errors and messages, the analytics event, the image purge, the audit helpers, the own-records checks, the services' type, and the repository as `repo`.

### `What the Test CRUD server functions do`

The service's place: after the permission check and the input validation, before the SQL. Plain functions, tested on PGlite.

### `type Reads = Pick<Services`

The public reads need only the database and the image store: there is no actor.

### `What the actor may do to each item they read`

`recordAccess` turns the actor and the scopes into a function the repository applies to each row, giving its `canEdit` and `canDelete`.

### `const target = (item:`

What the audit log names as a change's target: the type, the id and a readable label.

### `What an edit compares, and what its audit row shows`

An edit's audit row lists what changed. These lists say which fields count.

### `const SUMMARIZED`

The fields shown in the audit row, before and after.

### `const COMPARED`

The fields compared. The body and the images count as a change but are too long to show.

### `const summary = (item:`

An item reduced to the compared fields, with images as their ids.

### `export const list = (`

The admin list: the repository's read, with the actor's access on each row.

### `export const listTags`

The tag filter's options; no actor needed.

### `export const get = (`

One item, with the actor's access.

### `export const isSlugFree`

The slug check while typing.

### `A save may change whether the item is public`

Publishing is its own permission (decision 0355), and a save from the form can publish too, so the service checks it on saves as well.

### `function assertMayPublish(`

It compares the status before and after.

### `if (before === after || canGrant`

No change of status, or the actor may publish: allowed.

### `throw ruleError("FORBIDDEN"`

Otherwise a FORBIDDEN error, with a message for the log and one for the user, in their language.

### `Creates an item. With the client's id`

The create, safe to send twice.

### `export async function create(`

The lesson "A save, from the form to the row" follows this function line by line.

### `assertMayPublish(actor, "draft"`

A new item counts as a draft before, so creating it published needs the publish permission.

### `const { item, repeat } = await withAudit`

The insert and its audit row in one transaction.

### `const created = await repo.createTestCrud(`

The repository's create, with the user, the image store and the access function.

### `if (!created.repeat) {`

A first send is audited; a repeat records nothing twice.

### `return created;`

The transaction's result.

### `if (!repeat) await captureServerEvent`

After the commit, the analytics event, also only once. Then the item goes back to the server function.

### `Saves the item and its images, if nobody`

The edit. With only the `-own` permission, only an item the actor created.

### `export async function update(`

The input carries the item's id and the version the edit started from; the rest is the shared input.

### `const { item, removed } = await withAudit`

The save and its audit row, in one transaction.

### `await assertOwnRecords(actor, TEST_CRUD_SCOPES.edit`

First, access: an actor with only `test-crud:update-own` may edit only items they created. The creators are read inside the transaction.

### `const saved = await repo.updateTestCrud(`

The repository's versioned save.

### `assertMayPublish(actor, saved.before.status`

A save that changed the status must be allowed to; throwing here rolls the whole save back.

### `const changed = changes(`

What changed, as the audit row's before and after; `undefined` when nothing did.

### `if (changed) audit(`

A save that changed nothing records nothing.

### `return saved;`

After the commit, the images the item no longer uses are deleted from Cloudinary. If that fails, a scheduled cleanup retries later.

### `change: "edit"`

The analytics event, then the saved item.

### `Publish / unpublish; setting the status`

The list's Publish button.

### `export async function setStatus(`

The server function already checked `test-crud:publish`; there is no own-records scope for publishing.

### `const item = await withAudit(`

One transaction.

### `const result = await repo.setTestCrudStatus(`

The repository's one `UPDATE`.

### `if (result.changed) {`

Only a real change is audited, as a publish or an unpublish.

### `return result.item;`

The item as a list row.

### `change: "status"`

The analytics event, then the row.

### `Deletes one or many (and their images)`

Delete, one item or many. With only `test-crud:delete-own`, every item must be the actor's, or nothing is deleted.

### `export async function remove(`

The ids come from the list's selection.

### `const { items, removed } = await withAudit`

One transaction for the whole batch.

### `await assertOwnRecords(actor, TEST_CRUD_SCOPES.delete`

Access first, for every id at once.

### `const result = await repo.deleteTestCrud(`

The delete, one audit row per deleted item, and after the commit the files of their images are deleted.

### `if (items.length > 0)`

The analytics event counts what was deleted; the answer says how many.

### `// Public reads (/dev/test-crud)`

No actor here: the public functions run with `withPublic`.

### `export const listPublished`

The public list.

### `Missing and draft slugs are both NOT_FOUND`

The public item: the repository's `null` becomes a NOT_FOUND, which the page shows as its 404.

## src/functions/test-crud.ts
<!-- lines: all -->

### `import { createServerFn }`

Start's server function builder, the schemas and the list contract, the validator wrapper, the id schemas, the guards, and the service as `testCrud`.

### `Test CRUD admin server functions:`

The rule for every function in the file: the permission check first, the input validated with the shared schema, then one call into the service.

### `export const listTestCrud = createServerFn`

The admin list: read permission, the list's input. The lesson "A page, from the address to the HTML" reads it line by line.

### `Tags in use, for the list's tag filter`

A function whose name starts with `list` must take the list contract's input or say why not: here, the options are few and bounded.

### `export const getTestCrud`

One item, by an id that must be a UUID.

### `Whether a slug is free`

Called by the form's slug field while the user types; saving checks again.

### `With the client's id (optional)`

The create (decision 0304).

### `export const createTestCrud`

A `POST`, with the create permission and the create schema.

### `export const updateTestCrud`

Either update permission lets the call in (`requireAnyPermission`); the service then decides, per item.

### `export const setTestCrudStatus`

Publishing has its own permission.

### `Deletes one or many (bulk delete)`

Either delete permission, then the service decides per item. `bulkIdsSchema` caps how many ids one call may send.
