# The UI kit: the list page and the form

Notes for the module "The UI kit", part 2: the CRUD kit in `src/components/crud/`, the list page every admin list is and the frame every create or edit form sits in. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/components/crud/crud-list-page.tsx#entry
<!-- lines: all -->

### `An admin list page, assembled once`

What the component is: every part an admin list has, put together in one place, so a feature writes none of it. The feature passes its columns, its filters, its actions and its texts; the layout, the order and the behaviour are the kit's.

### `export function CrudListPage<Row`

Generic over the row, which needs only an `id`: every row of every table here has one (a UUID, `newId()`). The props (`Props<Row>`, above the region) are what the feature supplies: the title, `tableId`, `list`, `columns`, `getRowLabel`, and the optional filters, actions, delete and empty texts.

### `const { list, collection } = props;`

The two props that decide which view renders.

### `const rows = "rows" in list`

A list is either a page of a paginated list (`list.page`, what `useListPage` returns) or a short list read whole (`list.rows`, the roles). Either way the view gets an array, or `undefined` while a page has not arrived.

### `return collection ? (`

A list whose feature writes has a TanStack DB collection (`useCrudCollection`); a read-only list (the audit log) has none.

### `<LiveListView {...props} collection={collection}`

With a collection, the live view: the rows as the collection has them now.

### `<ListView {...props} rows={rows} />`

Without one, the rows as the server sent them, and no write marks.

### `The list with each row as its collection has it now`

Why the split: a hook can't be called on one render and not the next, so the hooks that read the collection live in a component that renders only when there is one.

### `function LiveListView<Row`

It takes the collection and the server's rows, and passes everything else through.

### `}: ViewProps<Row> & { collection`

`ViewProps` is the props without `collection`, plus the rows; here the collection is required.

### `return <ListView {...props} rows={useLiveRows`

`useLiveRows` lays the collection's state over the server's page: an optimistic insert shows at the top, an edit shows its new values, a delete is gone, before the server answers. `useRowMarks` gives each row its write state ("Saving…", "Not saved"), which the table draws beside the row's name (`WriteMark`). Both were read in "Collections and DbScope".

## src/components/crud/crud-list-page.tsx#remove
<!-- lines: all -->

### `Deleting rows: a "Delete" row action`

The `remove` prop: one object turns on everything deleting needs, the row action, the bulk button, the question and the toasts.

### `export type CrudRemove<Row> = {`

Generic over the row, so `can` is typed against it.

### `permission: Permission;`

The permission that offers Delete at all (`test-crud:delete`). The UI only hides: the server function checks the same permission again.

### `An own-records scope's other permission`

An own-records scope (decision 0444) gives a role `test-crud:delete-own`: it may delete only its own rows. Holding either permission shows Delete; which rows offer it is the row's own `canDelete`, which the server computed.

### `Deletes after the user confirmed`

The work itself, usually the feature's delete mutation (`mutations.remove.mutateAsync`). It rejects when the write failed, and by then `useCrudMutation` has already shown why and put the rows back.

### `Rows that can be deleted`

A per-row check: a system role can't be deleted, a row whose `canDelete` is false can't. "Delete selected" quietly leaves those out.

### `Selection checkboxes and`

Bulk delete is on by default; a list whose rows must be deleted one by one turns it off.

### `What deleting means`

The confirm's text, as a function: `m.key()` is called when the dialog opens, in the current locale, never when the module loads.

### `The write offers Undo`

With `undo`, deleting asks nothing: the rows go at once and the write's toast offers Undo (decision 0304). A delete that can be taken back doesn't need "Are you sure?"; one that can't, does.

## src/components/crud/crud-list-page.tsx#delete
<!-- lines: all -->

### `const confirm = useConfirm();`

The confirm as a promise (the lesson "Dialogs"): no dialog state on this page.

### `const canDelete = useCanAny(`

Whether to offer Delete at all: the user holds `remove.permission` or, in an own-records scope, `remove.own`. With no `remove`, `useCanAny()` is called with nothing and answers false. The hook is called every render either way, as hooks must be.

### `const canBulk = useCan(`

The same for the feature's own bulk buttons. `useCan()` with no permissions answers true, and `more` below still needs `bulkActions`.

### `const deletes = Boolean(`

Whether the bulk bar gets "Delete selected": a delete, the right to use it, and `bulk` not turned off.

### `const more = Boolean(`

Whether the bulk bar gets the feature's buttons.

### `const pagination = "rows" in list`

A list read whole has no pagination; a paged one has the props `useListPage` built.

### `const askDelete = async`

The one delete path, for the row action, the bulk button and the key. `done` runs once the user has said yes: the bulk bar passes `selection.clear`, so the selection empties only when the delete goes ahead.

### `if (!remove || selected.length === 0) return;`

Nothing to delete with, or nothing selected (every selected row failed `can`).

### `const count = formatNumber`

The count as the locale writes it: `formatNumber` from `src/lib/i18n` gives "३" on a Nepali page.

### `const label = selected.length === 1`

One row: its label ("Delete “Draft post”?"). Several: no label, and the texts say how many.

### `if (remove.undo) {`

The Undo path: no question, the selection cleared, the write started. Its failure is already shown by the write's own toast, so the `catch` only keeps the rejection from becoming an unhandled one.

### `const confirmed = await confirm({`

The question, styled as destructive. The title names the row or the count; the description is the feature's text or "This can't be undone."; the button says "Delete", not "OK".

### `if (!confirmed) return;`

Cancelled (or a second confirm replaced this one): nothing happens, and the selection stays. Confirmed: the selection clears.

### `try {`

The delete, then a toast that names what went: the label or the count. The rows have already left the table, because the mutation is optimistic.

### `} catch {`

A failed delete shows nothing more here: `useCrudMutation` toasted the error and rolled the rows back into the list.

### `const actionsOf = (row: Row)`

Each row's menu: the feature's own actions first.

### `...(rowActions?.(row) ?? []),`

Edit, duplicate, publish: whatever the feature gives for this row, or none.

### `...(remove && canDelete`

Then Delete, last, if this row can be deleted by this user.

### `id: "delete",`

A `RowAction` (the lesson "The table"): `destructive` draws it in red, `separated` puts a line above it, so it never sits next to Edit. `satisfies RowAction` checks the literal against the type without widening it.

### `const filtered =`

Whether any filter is on: a list with chips that shows nothing says "no matches" instead of "nothing yet".

### `const busy =`

A paged list is busy while the next page loads (the table dims); a list read whole never is.

### `useListShortcuts({`

The list's keys (below), told which rows may be deleted and how.

## src/components/crud/crud-list-page.tsx#render
<!-- lines: all -->

### `return (`

Every admin list is a full-width page (the standard's `pages` rule).

### `<PageHeader title=`

The one `<h1>`, the description and the header's buttons ("New …"), with the section's tabs under them.

### `{notice}`

A control the whole list depends on, between the header and the table. Most lists pass none.

### `{rows ? (`

Rows, even zero of them: the table. No rows yet: the skeleton at the bottom.

### /^\s*<DataTable$/

The table, the lesson "The table" read whole. Its id keys the user's preferences for it; the rows are the live ones.

### `getRowId={(row) => row.id}`

How the table names each row (its key and its `data-row-id`), and how it says a row aloud (in the checkbox's and the menu's labels).

### `sort={search?.sort}`

The sort from the URL, so the header shows which column sorts and in which direction.

### `busy={busy}`

Dims the rows while the next page loads.

### `rowMark={rowMark}`

Each row's write state, from the collection; `data-testid` names the table for the tests.

### `toolbar={`

The filter bar above the table, when the feature has filters and the page passes its search.

### `<FilterBar values={search}`

A GET form (the lesson "The filter bar"): it works without JavaScript. `preserve` keeps the sort and the page size when the filters change; the page number is dropped, so a new filter starts at page one.

### `activeFilters={filters ?`

The applied filters as chips, each removable, with "Clear all".

### `exportName={exportName}`

"Export CSV" when the feature names the file, and saved views when it turns them on.

### `bulkActions={`

The bar that appears when rows are selected, only when it would hold something.

### `{more ? bulkActions?.render(selection)`

The feature's buttons first, given the selection.

### `{deletes ? (`

Then "Delete selected".

### `onClick={() =>`

The same `askDelete` as the row action.

### `rows.filter((row) => selection.ids`

The selected rows the user may delete, and `selection.clear` as `done`: the selection empties once the user confirms.

### `rowActions={rowActions || remove`

A menu on each row only when there is something to put in it.

### `empty={`

What the table shows with no rows.

### `<EmptyState`

The kit's empty state (the lesson "The page's frame").

### `variant={filtered ?`

"No matches" when filters are on, "empty" when nothing exists yet: different words, and a different next step.

### `description={filtered ?`

The feature's text for each case; a list with no `filtered` text says the same both times.

### `primaryAction={`

With filters on, the way out is "Clear filters"; with nothing yet, the feature's action ("New post").

### `{pagination ? <Pagination`

The page links under the table, for a paged list.

### `<DataTableSkeleton`

Before the first rows: a skeleton as wide as the table will be (its column count) and in the table's own density (its `tableId`), so nothing moves when the rows arrive.

### `{children}`

Dialogs over the list, such as an edit opened by `?edit=<id>`, inside the same `<main>`.

## src/components/crud/crud-list-page.tsx#shortcuts
<!-- lines: all -->

### `const CREATE =`

The page's "New …" link, found by the attribute `NewButton` puts on it, inside `<main>` only.

### `The row that holds the focus`

Walks up from the focused element to its table row and reads the row's id. Focus anywhere in the row counts: the checkbox, the name's link, the menu button.

### `The key map's list jobs`

The keys every list has (decision 0311): C, J, K, E and Mod+Backspace.

### `function useListShortcuts`

A hook of the list page: it gets the rows, which of them may be deleted, and the delete path.

### `rows: ReadonlyArray<Row> | undefined;`

`undefined` while the first page loads: no row keys then.

### `// Whether the page shows a "New …"`

Whether to bind C at all. The link is drawn by the page's header, and whether it is drawn depends on the user's permissions.

### `useEffect(() => setCreatable(`

After every render, look for the link: an effect, because the DOM it reads exists only after the render. A key bound to nothing would show in the shortcuts dialog and do nothing.

### `const focused = () =>`

The focused row's data, from the rows the list has.

### `const scope = () =>`

Row keys move within the page's `<main>`, never into a dialog's table.

### `useActionShortcuts({`

Binds named jobs; the key for each is the key map's, so every list answers the same keys, and a job set to `undefined` is left unbound.

### `create: creatable ?`

C clicks the "New …" link, as a user would.

### `next: rows?.length`

J and K move the focus to the next or the previous row (`focusAdjacentRow`, the lesson "The table").

### `edit: rows?.length`

E opens the focused row: its first link, the record's name (`RecordLink`).

### `delete: rows?.some(deletable)`

Mod+Backspace deletes the focused row through the same `askDelete` as its menu, question included. Bound only when some row may be deleted.

## src/components/crud/new-button.tsx
<!-- lines: all -->

### `import { Link } from "@tanstack/react-router";`

The router's `Link`, the plus icon, the kit's `Button`.

### `import type { AdminPath }`

Two types from features: the admin's paths and the permission names. Shared code imports no feature, but a type-only import is erased at build, and the standard's `import-boundary` rule allows it.

### `import { useCan }`

The UI's permission check.

### `"New …" in a list's header and empty state`

One button for every list's create link. The attribute it carries is what the list's C finds.

### `export function NewButton({`

Where it goes, who may see it, and its text ("New post").

### `to: AdminPath;`

`AdminPath` is the admin's route paths, so a typo in `to` fails the type check.

### `if (!useCan(permission)) return null;`

No permission, no button: a user who may not create sees no create link, and C stays unbound.

### `return (`

`asChild`: the button's look on the link itself, so it is one element and still a link (open in a new tab works).

### `<Link to={to} data-shortcut="create">`

The attribute `CREATE` in the list page looks for.

### `<PlusIcon aria-hidden />`

The icon is decoration; the text is the name.

## src/components/crud/record-link.tsx
<!-- lines: all -->

### `import { Link, type RegisteredRouter`

`ValidateLinkOptions` and `RegisteredRouter` are the router's types for "a link's props, checked against this app's routes".

### `import type { Permission }`

The permission type, type-only, and `useCan`.

### `A link to a record, shown as a link`

The props, exported so a column can type its cell.

### `export type RecordLinkProps<TRouter`

Generic as the router's own `Link` is, so `link` is checked against the real routes: a wrong path or a missing `$id` param fails the type check.

### `Where the record opens`

`link` is what you would pass to `<Link>`: `to` and `params`.

### `children: ReactNode;`

The record's name.

### `A second, quieter line under the name`

An optional second line in a monospace face, truncated.

### `} & (`

Then exactly one of two ways to say who may open it: a union, each side forbidding the other's prop (`?: never`), so passing both, or neither, fails the type check.

### `Who may open it: everyone else gets the name as plain text.`

A permission, for a list whose rows say nothing about access.

### `allowed?: never;`

…and then no `allowed`.

### `Whether this user may open this record, as the server said`

The row's own `canEdit`, computed by the server: in an own-records scope (decision 0444) the user may open some rows and not others, and only the server knows which.

### `permission?: never;`

…and then no `permission`.

### `A record's name in a list's first column`

The first column of a list: a link for those who may follow it, text for the rest. The route refuses them anyway; the link would only lead to a 403.

### `cell: (row) => <RecordLink`

The usual use, in a column's `cell`.

### `A list whose rows carry no`

The other form, by permission.

### `export function RecordLink<TRouter extends RegisteredRouter, TOptions>(`

An overload: the signature callers see, generic so each call's `link` is checked against the routes.

### `props: RecordLinkProps<TRouter, TOptions>,`

The props, typed against the call's own router and options.

### `): ReactNode;`

The overload's return type.

### `A link to a record when the user has`

The implementation, with the default type parameters. TypeScript checks calls against the overload above and the body against this one.

### `export function RecordLink({ link, permission`

Destructures both access props; only one of them is set.

### `const can = useCan(`

The permission when named (`useCan()` with none answers true), and `allowed` when given (absent counts as true). Both must allow.

### `return (`

A fragment: the name and its detail line sit in the cell together.

### `{can ? (`

Allowed: the link, underlined on hover. E (the list's key) follows the first link of the focused row, which is this one.

### `<span className="font-medium">{children}</span>`

Not allowed: the same name, the same weight, not a link.

### `{detail ? <div`

The second line, muted and monospaced (a slug, a path), cut with an ellipsis rather than wrapping.

## src/components/crud/use-crud-form.tsx#submit
<!-- lines: all -->

### `const onSubmit = async`

What the form runs on submit: TanStack Form's `onSubmit` gets the values and the form's API, and only after the client-side validation passed.

### `mounted.current = formApi;`

Keeps the form, so a refusal that comes back later (`giveBack`) can put its errors on these fields.

### `try {`

Every failure below, a refusal or a crash, ends in the `catch`.

### `const input = toInput(value);`

The form's values to the server's input, through the same schema the server validates with: the form's strings become the input's types.

### `if (quick(item ? "update" : "create"))`

An optimistic save of this kind (the feature passed `optimistic.create` or `optimistic.update`). The save counts as done at once, so leaving the form asks nothing.

### `const call = { values: value`

What a refusal needs to reopen the form: the values as typed, and the address the form was at.

### `const edit = { ...input`

An edit sends the record's id and the version it started from (`updatedAt`): the server refuses a save made over an older version. The call is kept under the input object itself, in a `WeakMap`, then the write starts without waiting.

### `const made = { ...input, id: newId() };`

A create sends an id the browser made (a UUIDv7): the optimistic row and the server's row are the same row, and a retried create doesn't make two (the repository's `insertOnce`).

### `return;`

Nothing to wait for: the write's `onChange` closes the form, and the row shows in the list.

### `let result: TCreated | TUpdated;`

The save that waits: what the server answered and the toast's text.

### `const updated = await updating.mutateAsync`

An edit, with the id and the version; the feature's `messages.saved` can name what was saved, else "Changes saved.".

### `const created = await creating.mutateAsync`

A create, and its toast ("Created." or the feature's own). Either way the save is then marked done, so leaving no longer asks.

### `toast.success(message);`

The success toast, after the server said yes.

### `// First leave`

Leave first (back to the list, close the dialog): the edit page's query is then unused, and invalidating it below won't refetch a page nobody is on.

### `await Promise.all(invalidate.map`

Then mark the feature's queries stale (usually `keys.all`): the list the user lands on refetches and shows the saved row.

### `} catch (error) {`

A refusal: field errors on their fields, a form-level message in the summary, a stale version shown as the notice (an edit only: a create has no version). `handleSaveError` was read in "The form kit".

## src/components/crud/use-crud-form.tsx#result
<!-- lines: all -->

### `return {`

What the feature gets: props for `useAppForm` and the state `CrudForm` shows.

### `Spread into useAppForm`

`formProps` is spread into the feature's `useAppForm({ ...formOptions, ...crud.formProps })`. A form reopened after a refused optimistic save also gets the values that were typed as its defaults.

### `Set after a stale save`

`stale` is a function only after a stale save, and only when the feature said what to reload: `StaleVersionAlert` shows a "Reload" button that runs it.

### `await queryClient.refetchQueries`

Refetch the record's query (`active`: only if a page shows it), and throw if that fails.

### `toast.error(errorMessage(error));`

A reload that failed: the localized message, and the notice stays.

### `A new version re-keys the form`

The new version changes the form's key (`crudFormKey(item)` is `id@updatedAt`), which remounts the form with the record's new values. The notice and the values given back are dropped; `reloads` counts up, and `CrudFormReturned` resets the form when the version on the page was already the newest.

### `True once saved`

Read by the unsaved-changes guard: after a save, leaving asks nothing.

### `A refused optimistic save this form`

The refusal to put on the fields once they exist, and what to do on a stale version.

### `How many times "Reload" ran`

The count `CrudFormReturned` watches.

## src/components/crud/use-crud-form.tsx#give-back
<!-- lines: all -->

### `Each optimistic save: the values to give back`

Each optimistic save's call, keyed by the input object that went to the mutation. A `WeakMap` holds no input alive: once the write is done and forgotten, its entry goes too.

### `const giveBack = (error: Error, input: object)`

Called by the write's `onFailure` when an optimistic save was refused: the form has probably closed already.

### `const call = sent.current.get(input);`

The save's values and address. A failure from a save this form didn't make has none, and is left alone.

### `const form = mounted.current;`

The form, if it is still mounted (it clears itself on unmount).

### `// Where the router is going`

`latestLocation` is where the router is going; `state.location` is where it was. The comment says why that matters.

### `if (form && router.latestLocation.href`

The form is still there and nothing navigated away (a dialog that hadn't closed yet): the errors go straight on its fields.

### `// Still open (nothing navigated)`

The save no longer counts as done, so leaving asks again; then the errors, or the stale notice.

### `// Leaving: the form may still be on screen`

The form is gone or going: remember the values and the error under the form's address, in the module's `returned` map.

### `returned.set(call.href`

The next `useCrudForm` mounted at that address reads it (`given`) and opens with the input and the errors.

### `void router.navigate({ href: call.href });`

Then go back to where the form was: the user sees their form again, with what they typed and why it was refused (decision 0304).

### `const quick = (kind: "create" | "update")`

Whether a kind of save is optimistic here.

## src/components/crud/use-crud-form.tsx#crud-form
<!-- lines: all -->

### `A create or edit form on its own page`

The frame around a form's fields on a page of its own. In a dialog, `FormDialog` is the frame instead (the lesson "Dialogs").

### `export function CrudForm({`

The form, the state from `useCrudForm`, an optional rail, and the fields as children.

### `form: { AppForm: ComponentType<PropsWithChildren> };`

Only the part of the form it needs: `form.AppForm`, the provider that gives the fields their form. Typing it this narrowly keeps `CrudForm` free of the form's value types.

### `crud: CrudFormState;`

What `useCrudForm` returned, minus `formProps`.

### `beside the form: help`

Rails beside the form, a class, the fields, and a test id.

### `const element = useRef<HTMLFormElement>(null);`

The `<form>` element itself.

### `useActionShortcuts({ save:`

Mod+S anywhere on the page submits the form, through `requestSubmit()`: the same path as the Submit button, validation included.

### `return (`

Everything inside `form.AppForm`, so each part can read the form.

### `<Guard saved=`

Asks before leaving with edits not saved: unless the save went through, or the values are still the defaults.

### `<FormLayout rail={rail}>`

The form's layout (decision 0309): a readable column, with the rail beside it on a wide screen.

### `<Form ref={element}`

The kit's `<form>`: it submits through TanStack Form and validates without the browser's own bubbles.

### `{crud.stale ?`

The stale notice, first in the form, with "Reload".

### `<FormErrorSummary />`

The summary of what is wrong, above the fields, then the fields.

### `<CrudFormReturned crud=`

Last: puts a returned refusal on the fields, once they are mounted.

## src/components/crud/write-mark.tsx
<!-- lines: all -->

### `import { CircleAlertIcon, LoaderCircleIcon }`

Two icons, the kit's `Button`, the mark's type, `cn` and the messages.

### `A row's write state, beside its name`

The mark a row carries while its write is out (decision 0304). `DataTable` draws it from `useRowMarks`.

### `export function WriteMark({ mark, className }`

The mark, and a class for where it sits.

### `if (!mark) return null;`

No write out: nothing.

### `if (mark.state === "saving") {`

Saving, retries included: a small muted line.

### `data-state="saving"`

`data-state` says which state, for the tests and for styling.

### `<LoaderCircleIcon`

A spinner that turns, unless the user asked for reduced motion; hidden from screen readers, since the text says it.

### `{m.crud_saving()}`

"Saving…".

### `className={cn("inline-flex flex-wrap`

The last try failed: the same place, in the destructive colour, wrapping on a narrow column.

### `data-state="failed"`

The failed state, for the tests.

### `<CircleAlertIcon`

An icon beside the words, not instead of them: the colour is never the only sign.

### `{m.crud_write_failed()}`

"Not saved".

### `{mark.retry ? (`

"Retry" sends the same write again (same id, so it can't save twice).

### `{mark.discard ? (`

"Discard" drops the write and puts the row back as the server has it.

### `A value only the server knows`

A cell the browser can't fill for a row it is still creating: a time the server sets, a total.

### `export function PendingValue()`

A dash for the eye, and words for a screen reader.

### `<span aria-hidden>…</span>`

The visible mark, hidden from screen readers.

### `{m.crud_write_pending()}`

What a screen reader says instead: known once saved.

## src/components/crud/undo-toast.ts
<!-- lines: all -->

### `import { toast } from "sonner";`

The toast library, and the messages.

### `How long a change can be taken back`

Five seconds: the toast's life, and how long a held delete waits before it is sent.

### `The kit's one Undo toast`

Every change that can be taken back says so the same way (decision 0310).

### `undoToast(m.<feature>_<part>_deleted()`

A feature's use: the message, and what Undo runs.

### `export function undoToast(`

The message, the undo, and the life (five seconds unless told otherwise).

### `return toast(message`

A plain toast with an action button: "Undo", from the messages, called now, at the time of the change.
