# CRUD: building a feature

The one way to build an admin section (decision 0173; writes through TanStack DB, 0294). Test CRUD, users, roles, the permission matrix and the audit log follow it, and `pnpm new:feature` generates it. Start there:

```bash
pnpm new:feature projects --title "Projects" --title-ne "परियोजनाहरू"   # an admin section
pnpm new:feature pages --public --localized                              # + public pages, text in both languages
```

- **What it writes:** the table and its migration, everything below, messages in both languages, stories with their mocks, a PGlite test, and an entry in every shared list (permissions, audit actions, sidebar, palette, guard test, e2e pages, and for `--public` the sitemap and route-SEO test).
- **`--public`:** a slug and a "published" switch, plus public list and detail pages under `_public` (`listSeo()`/`seo()`, in the sitemap), read without signing in.
- **`--localized`:** the title and summary are `{ en, ne }` (`LocalizedField`), searched in both languages and shown in the reader's.
- **Its rules:** it refuses to run with uncommitted changes to tracked files, and puts the tree back if anything fails (decision 0175).
- **`--in <product>`** (decision 0314): a module of Taskline, Marquee, Chaal or Kharcha instead of an admin section: `pnpm new:feature saved-views --in kharcha --title "Saved views" --title-ne "…"`. It writes `src/features/<product>/<module>/` (schema, search, keys, queries, collection, the page and its story), the server module (every call on the caller's own rows, another user's row NOT_FOUND), `src/functions/<product>/<module>.ts` on the product's guards, the table `<prefix>_<module>` and its migration `NNNN_<product>_<module>.sql`, the page `/app/<product>/<module>` in the product's shell (search, paging, an add form and a delete with Undo, both optimistic), messages, and `tests/server/<product>-<module>.test.ts`, the module's access matrix. Its rows go in the schema's index, the product's list in the guard test, the browser review's pages and the product's paths in `strip-demo`. The templates are `scripts/templates/module/`, one set for the four products; what differs between them is the table `PRODUCT_HOSTS` in `scripts/lib/feature-templates.ts`. Then: your columns, a link in the product's navigation, and the guest's rows on sign-up if they should move (the product's guide, "Adding to …").

The result passes every gate as generated, and follows the standard exactly (`tests/unit/standard/generator.test.ts` checks the templates). It is Test CRUD's code, line for line where the two can be (decision 0319): a title, a summary and for `--public` a slug and a "published" switch, an optimistic form and delete with Undo, a create that sends the client's id and an edit that is safe to send again. `tests/unit/standard/generator-test-crud.test.ts` renders the templates as `test-crud` and fails on any line Test CRUD does not have in the same order, except those `generator-test-crud.json` lists with their reason: change a shared line on both sides, and take a listed line off when it matches again. Then add your columns: the table, the input schema, the DTOs, the form, the columns, the messages. The generator records its own migration as shipped (decision 0315), so your columns get a migration of their own: `pnpm db:generate`, then `pnpm db:lint --ship`.

**The standard** ([conventions.md](conventions.md), "The standard"; decision 0297) names every file, export, verb and guard below, and says the one way for each thing. `pnpm standard` checks it in two seconds.

## The shape

```
src/features/<name>/             search.ts      the URL contract (route files import only this, 0151)
                                 schema.ts      inputs (strict), DTO schemas, form values
                                 keys.ts        Query keys (createCrudKeys)
                                 queries.ts     queryOptions (reads) + mutationOptions (writes)
                                 collection.ts  the list's rows as a TanStack DB collection (crudCollection)
                                 columns.tsx    DataTable columns     filters.tsx  controls + chip specs
                                 labels.ts      enum labels           commands.ts  palette actions
                                 components/    <name>-list, <name>-form, <name>-detail, <name>-pending (<thing>-<role>.tsx)
                                 hooks/  lib/   use-<thing>.ts hooks; everything else, with no React
src/functions/<name>.ts          createServerFn → requirePermission, withServices → validator → one service call
                                 names: list, get, create, update, delete, set<Field> (the standard's verbs)
src/server/<name>/               repository.ts (Drizzle over an injected Db) + service.ts (rules, audit, versions)
src/routes/_admin/admin/<name>/  route.tsx, index.tsx, new.tsx, $id.tsx: literal createFileRoute objects
```

The shared pieces: `src/lib/crud/` (keys, schema, filters, route helpers, `crudCollection` with `deleteRows`/`updateRows`), `src/components/crud/` (`CrudListPage`, `useCrudCollection`/`useLiveRows`, `useCrudMutation`, `useCrudForm`/`CrudForm`, `NewButton`, `RecordLink`), `src/server/db/crud.ts` (repository helpers), `src/middleware/services.ts` and `src/server/services.ts` (what a handler hands to its service). They are React-free where they can be: route helpers in `src/lib/crud/route.ts` (routes only, it needs the Start runtime), components in `src/components/crud/`.

## URL contract (`search.ts`)

```ts
export const projectList = listSchema({
	sorts: ["-updated", "updated", "title", "-title"],          // the first is the default
	filters: { status: enumParam(["all", ...PROJECT_STATUSES], "all") },
});
export type ProjectSearch = z.output<typeof projectList.search>;
export type ProjectListInput = z.output<typeof projectList.input>;
```

`listSchema` adds `q`, `sort`, `page` and `pageSize` and returns the `search` schema (the route's `validateSearch`: forgiving, unknown keys such as utm tags are dropped), the list function's `input` (strict, page size resolved), the `defaults` (kept out of links) and the `filterKeys`. A route search with UI-only params extends it (`projectList.search.extend({ edit: … })`) and removes them in `loaderDeps`.

## Schemas and DTOs (`schema.ts`)

- **Inputs are `z.strictObject`:** an unknown key is a BAD_REQUEST. One schema for the form and the server function; the update schema extends it with `id` and `updatedAt: versionSchema()` (0122).
- **DTOs are schemas too:** the repository parses its rows with them. `isoDateTime()` (a `z.codec`) turns a row's Date into the ISO string on the wire, and fields the DTO doesn't name are left out, so there are no hand-written mappers and no `toISOString()`. A schema is named `<thing>Schema` and its type is the same name without `Schema`: `projectListItemSchema` and `type ProjectListItem = z.output<typeof projectListItemSchema>`.
- **Shared pieces:** `idSchema` (`{ id }`: a function's input and a `$id` route's params), `bulkIdsSchema()`, `slug()`, `localizedText()` and `required()`/`optionalText()` from `src/lib/validation.ts`.

## Server

```ts
// src/functions/projects.ts: thin, literal (Start extracts server functions statically)
export const updateProject = createServerFn({ method: "POST" })
	.middleware([requirePermission("projects:update"), withServices])
	.validator(zodInput(projectUpdateSchema))
	.handler(({ data, context }): Promise<ProjectDetail> => projects.update(context, data));
```

- **Order:** `requirePermission` first (the guard test checks it; `requireAnyPermission` for an own-records scope's two, below), then `withServices`, which adds `context.db`, `context.actor` (the one `Actor` type, `features/rbac/types.ts`) and `context.imageStore`. Public reads use `withPublic` (no actor).
- **Names:** `listX`, `getX`, `createX`, `updateX`, `deleteX`, `setXStatus`, with explicit return types. Services are called through their module (`projects.update`) and take the call's services first: `update({ db, actor }: Services, input)`. Tests pass their own (`{ db, actor: { id, isAdmin, permissions }, imageStore: null }`).
- **Repository helpers** (`src/server/db/crud.ts`), one rule each:

  | Helper | Rule |
  | --- | --- |
  | `listPage(db, table, { input, where, sort, map })` | count, clamp the page, read it in `sort` order (the id breaks ties), `map` the page's rows in one go |
  | `findOrThrow(db, table, id, what)`, `notFound(what)` | a missing record is NOT_FOUND |
  | `updateVersioned(tx, table, { id, version, set, what })` | the version is checked in the UPDATE's WHERE; zero rows is NOT_FOUND or a stale CONFLICT. No separate lock |
  | `uniqueViolation(error, { constraint: { field, message } })` | insert or update, then map the violation to a field error; never check first (it races) |
  | `isValueFree(db, table, column, value, exceptId)` | the form's check while typing (the save still relies on the constraint) |
  | `uniqueSlug(tx, table, column, base, reserved)` | `base`, `base-2`, `base-3`… (role keys) |
  | `withAudit(db, actor, (tx, audit) => …)` | the transaction, and the audit rows the change reports, in it |

- **Own records (0444):** editing and deleting let in `<name>:update-own` and `delete-own` too: the functions use `requireAnyPermission("<name>:update", "<name>:update-own")`, the service calls `assertOwnRecords(actor, SCOPES.edit, () => repo.<name>Creators(tx, ids))` before it writes, and every DTO carries `canEdit` and `canDelete` (the service hands the repository `recordAccess(actor, SCOPES)`). [rbac.md](rbac.md), "Own records".
- **Audit:** every change of admin data and content is audited, creates and edits too (0173 widens 0132). Edits record `changes(before, after, compared, recorded)`: only the fields that changed, long ones (a body) counted but not copied; an unchanged save records nothing.

## Routes

```ts
export const Route = createFileRoute("/_admin/admin/projects/")({
	...listSearch(projectList.search, projectList.defaults),
	loaderDeps: ({ search }) => search,
	loader: async (route) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { projectListQueryOptions } = await import("@/features/projects/queries");
		return listLoader(route, { tableId: PROJECTS_TABLE_ID, query: projectListQueryOptions });
	},
	head: titleHead(m.projects_title),
	pendingComponent: ProjectsPending,
	component: ProjectList,
});
// $id.tsx
loader: async ({ context, params }) => {
	const { projectDetailQueryOptions } = await import("@/features/projects/queries");
	return { title: (await loadDetailOr404(context.queryClient, projectDetailQueryOptions(params.id))).title };
},
```

- **A route imports `search.ts` statically and `queries.ts` inside its loader** (0194, 0197): one static import of `queries.ts` puts every server-function stub of the feature in every page. The standard's `route-import` rule checks it.
- **Literal route objects:** helpers fill `search`, `loader` and `head` only; `component` and `pendingComponent` are written in the object so the router splits them out (0151).
- **Components read the URL with `getRouteApi("/_admin/admin/projects/")`,** never by importing the route file.
- **Section layout** (`route.tsx`): `assertRoutePermission` for the read permission and the breadcrumb.

## List page

```tsx
<CrudListPage
	title={m.projects_title()} description={m.projects_description()} actions={<NewProjectButton />}
	tableId={PROJECTS_TABLE_ID} list={useListPage({ tableId, search, query: projectListQueryOptions })}
	collection={collection} columns={projectColumns} getRowLabel={(row) => row.title} search={search}
	filters={{ controls: <ProjectFilterControls search={search} />, ...projectFilters.applied(search) }}
	rowActions={(row) => [{ id: "edit", label: m.crud_edit(), hidden: !row.canEdit, render: … }]}
	remove={{ permission: "projects:delete", own: "projects:delete-own", can: (row) => row.canDelete, run: (ids) => remove.mutateAsync(ids) }}
	empty={{ description: m.projects_empty(), filtered: m.projects_empty_filtered(), action: <NewProjectButton /> }}
/>
```

- **It renders:** the header, `FilterBar` and the chips, the DataTable, `Pagination`, the empty state (nothing yet, or nothing matching with "Clear filters"), and for `remove` a Delete row action and "Delete selected", each confirmed (`useConfirm`) and toasted with the shared messages. A short list read whole passes `list={{ rows }}` (roles). With `collection` (every list that writes passes it), each row shows as the collection has it now: an optimistic change, a deleted row gone.
- **Filters:** `defineFilters<ProjectSearch>([textChip("q", m.crud_search), choiceChip("status", label, text), eachChip, rangeChip, flagChip])`. Each spec makes the chip of one applied filter; their keys are what "Clear all" resets.
- **Columns:** a constant (a factory only when they depend on something: the users list marks the signed-in user). The name column is a `RecordLink` (a link for users who may edit, text for the rest): `allowed={row.canEdit}` where rows carry it, `permission` where they don't.
- **"New":** `NewButton` (`to`, `permission`); the pending component reuses it.

## Writes

```ts
// features/projects/collection.ts: one line per list
export const projectRows = crudCollection<ProjectListItem>("projects", projectKeys.lists());

// the list component
const collection = useCrudCollection(projectRows);
const remove = useCrudMutation(projectMutations.delete(), {
	invalidate: [projectKeys.all],
	optimistic: (ids) => deleteRows(collection, ids),
});
const setStatus = useCrudMutation(projectMutations.setStatus(), {
	invalidate: [projectKeys.all],
	optimistic: ({ id, status }) => updateRows(collection, [id], (row) => { row.status = status; }),
});
```

And deletes with Undo instead of a confirm: `undo: (ids) => deletedMessage(collection, ids, (row) => row.title)` on the hook, `undo: true` on `CrudListPage`'s `remove`.

- **Every write that changes a list's rows is optimistic, through TanStack DB** (decisions 0294, 0304). The list's collection (`crudCollection(name, keys.lists())`) holds the rows of **every cached page** and follows the Query cache, so there is one per list, whatever the page or the search. `optimistic` changes it (`insertRows`, `deleteRows`, `updateRows` with an Immer-style draft, or the collection's own `update`/`delete`) inside a DB transaction that stays open until the server has answered: the rows change at once on every page, marked "saving".
- **`mutationOptions` live in `queries.ts`** (a key and the server function). `useCrudMutation` runs them through the write engine (`src/lib/crud/write.ts`, state.md, "Writes"): one write at a time per row, an edit queued behind another sending the version that one returned; a *refusal* (an AppError under 500) puts the rows back with the shared "nothing was changed" toast (a stale CONFLICT offers a reload); an *unknown* failure (the network, a 5xx) keeps the change and is tried again, waiting while offline, and after the last try the row says "Not saved" with Retry and Discard. Afterwards it invalidates `invalidate` and ends the change only once the lists are read again (no flick back). A write that changes no row (resend an invitation, an export) leaves `optimistic` out: it waits for the server and is not tried again.
- **A write with `optimistic` must be safe to repeat** (it may be sent again after a lost answer). An edit is when its repository passes `repeat` to `updateVersioned` or `saveVersioned` (the row is returned when it already holds what the edit sets and `repeat` says its child rows do too; Test CRUD compares its images). A delete by ids and a `set<Field>` are. A create is when it sends the client's id: `newId()` in the browser, `clientIdSchema()` in the input (optional), `insertOnce(tx, table, values, { isOwn, what })` in the repository, which returns the creator's row on a repeat (the service then audits nothing) and refuses another's id. Test CRUD's create is the example.
- **Where a new row shows:** at the top of the list's current page, marked "saving", with its `serverOnly` columns (a time the server sets, a total) as "…", until the refetch puts it where the server's order and filters say, which may be another page (`useLiveRows`).
- **Reads stay Query's:** the loader, the page, its totals and its order. `CrudListPage` shows each of the page's rows as the collection has it (`useLiveRows`); a page that draws its own list calls `useLiveRows(collection, rows)` itself (the media grid, the permission matrix, the portfolio's ordered sections, which sort by the `sortOrder` a move changes).
- **Where the collection may be imported:** components only, below `<DbScope>` (the admin layout mounts it; Storybook's providers too). Never a route file or `queries.ts`: TanStack DB would land in every page's JavaScript (0189), and `scripts/check-bundle.ts` fails.

## Forms

```tsx
const crud = useCrudForm({
	item, toInput: (values) => projectInputSchema.parse(values),
	create: projectMutations.create(), update: projectMutations.update(),
	invalidate: [projectKeys.all], reload: item && projectKeys.detail(item.id),
	onSaved: () => navigate({ to: "/admin/projects" }),
});
const form = useAppForm({ ...projectFormOptions(item), ...crud.formProps });
return <CrudForm form={form} crud={crud}>…fields, StickyFormBar…</CrudForm>;   // rendered with key={crudFormKey(item)}
```

- **`formOptions` per feature** (default values from the record, `formValidators(schema)`); `withForm` sections share it (Test CRUD's details section).
- **`useCrudForm`** saves through the mutations (an edit sends `id` and `updatedAt`), puts server field errors on their fields, turns a stale CONFLICT into `StaleVersionAlert`, toasts (`messages` get the input and the server's answer), calls `onSaved`, then refreshes `invalidate`. Every admin form and dialog saves through it, an action dialog too (invite, deactivate, a typed confirm): its one mutation is `create`, with no `item`. No hand-written `useMutation` + `handleSaveError` in the admin.
- **Optimistic forms** (decision 0304; Test CRUD's form): `optimistic: { create, update, close }`. `create(input, values)` puts the row in the list (`insertRows(rows, [draft])`, the input carrying the client's id), `update(input, values)` changes it (`updateRows`), and `close` leaves the form at once; there is no success toast, the row shows it. A refusal opens the form again at the address it was submitted from, with what was typed and the error on its field (or the stale notice); `CrudForm` renders the returned errors, a dialog renders `CrudFormReturned` last inside `form.AppForm`. The draft row comes from the form (Test CRUD's `lib/draft-row.ts`); a value only the server knows is a `serverOnly` column. Forms without `optimistic` wait for the server as before; the generator's form still does.
- **Reload, one way:** "Reload" refetches the record's query (`reload`); the record's new version changes `crudFormKey(item)`, which remounts the form with fresh defaults. A dialog reads its record from the list's cache by id for the same reason (roles, users).
- **Page or dialog:** `CrudForm` (guard, `<form>`, stale alert, error summary) on a page; `FormDialog` with `stale={crud.stale}` in a dialog.
- **As you type:** `slugValidators` (follows its source field) and `availabilityValidators` (an email that's taken) run debounced server checks; the save still checks.
- **Masked dialogs** that load their record use `QueryDialog` (loading, error, then the content).

## Permissions

`useCan` and `<Can>` are the only checks in UI code; rules that compare two people's permissions use `canGrant(actor, permissions)` on both sides (`features/rbac/types.ts`). Every new permission goes in the catalog with its label; the matrix groups resources under the sidebar's groups. The section itself is an `ADMIN_SECTIONS` entry (sidebar, palette), and its actions go in `features/<name>/commands.ts`.

## Tests and the gates

A PGlite service test per feature (create, list, a stale edit, delete, the audit rows, a create and an edit sent twice, own items with only the `-own` permissions), the function file in `tests/server/functions-guards.test.ts`, every page in `e2e/support/pages.ts` and, if public, in `tests/unit/route-seo.test.ts`. The generator writes all of these.

## Pitfalls already solved

- **Strict inputs, forgiving URLs:** never `z.strictObject` for `validateSearch` (links carry utm tags); a list input is strict, so remove UI-only params (`edit`) before using the search as the input.
- **`requirePermission` first:** `withServices` goes after it, so a refused call builds nothing; the guard test's regex allows exactly that.
- **The collection is built over `keys.lists()`,** the prefix of every page: built over one page's key, another page shows a deleted row. A list whose answer is neither a page nor an array gives `crudCollection` a third argument that reads its rows (Taskline's templates).
- **`optimistic` changes drafts, it doesn't return rows:** `updateRows(collection, ids, (row) => { row.status = status; })`. A row that isn't on any cached page is skipped, and the server is called all the same.
- **A route `loader` is a function of the route context** (`async (route) => { …; return listLoader(route, …); }`): passing the helper's result directly loses the loader deps' inferred type.
- **Uniqueness is the constraint's job:** a unique index (`role_name_lower_unique`, a slug's `…_slug_unique`) and `uniqueViolation`; the typing-time check is a courtesy.
- **Better Auth's `timestamp` columns have no time zone:** `sameVersion` compares them in UTC, which is how Drizzle writes and reads them.
- **Admin lists write through TanStack DB, read through Query** (0294, which supersedes 0174): don't patch the Query cache by hand (`setQueryData`) for an optimistic change, and don't build a collection per page. The showcase apps and Taskline write the same way (0321, 0324): every collection is a `crudCollection`, and query collections with their own handlers are not used (state.md, "DB").
