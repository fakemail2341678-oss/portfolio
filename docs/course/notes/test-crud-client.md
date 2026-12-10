# Test CRUD's browser side, line by line

Notes for the module "Test CRUD, line by line": the keys, the queries, the collection, the URL contract, the filters, the routes, the list page and the form, each shown whole. Each `###` is the line a note starts at, found by its text, never by its number.

## src/features/test-crud/keys.ts
<!-- lines: all -->

### `import { createCrudKeys }`

The shared key builder, and the types of the inputs the keys hold.

### `const keys = createCrudKeys`

The keys every CRUD feature has, built the same way: `all`, `lists()`, `list(input)`, `detail(id)`. Each starts with `"test-crud"`.

### `Test CRUD's Query keys`

The feature's keys: the shared ones, spread in.

### `The tag filter's options`

A key of its own, under `all`, so invalidating `all` after a save refreshes the tags too.

### `Public reads are separate`

The public pages' keys, under `"public"`, so an admin list and a public list of the same items never share a cache entry.

## src/features/test-crud/queries.ts
<!-- lines: all -->

### `import { mutationOptions, queryOptions }`

TanStack Query's option builders, the server functions (admin and public), the keys and the types.

### `Reads: loaders`

A read is a function that returns options: the loader awaits them with `ensureQuery`, the component reads them with `useSuspenseQuery` or `useListPage`.

### `export const testCrudListQueryOptions`

The admin list: the key holds the whole input, so each page, sort and filter has its own cache entry. The function calls the server function with the input under `data`.

### `export const testCrudTagsQueryOptions`

The tag filter's options.

### `export const testCrudDetailQueryOptions`

One item, for its edit page. `staleTime: Infinity` keeps it from refreshing in the background: the form's defaults come from it, and a refresh would change them while the user types.

### `export const publicTestCrudListQueryOptions`

The public list, always 12 cards a page.

### `export const publicTestCrudDetailQueryOptions`

One public item, by its slug.

### `Writes, keyed`

The writes. `useCrudMutation` and `useCrudForm` add the optimistic change, the retries and the invalidation; these only say which call and under which key.

### `export const testCrudMutations`

The create. The lesson "A save, from the form to the row" reads it line by line.

### `update: () =>`

The edit: the shared input with the item's id and version (`Versioned`).

### `setStatus: () =>`

Publish or unpublish.

### `delete: () =>`

Delete one or many: the list's selection becomes `{ ids }`.

## src/features/test-crud/collection.ts
<!-- lines: all -->

### `import { crudCollection }`

The shared builder, the keys and the row's type.

### `The list's rows as a TanStack DB collection`

Why it lives in a file of its own: TanStack DB is a sizeable library, and only the components that write import this file, so no route and no other page pays for it (decision 0189).

### `export const testCrudRows`

The collection gathers the rows of every cached list query under `testCrudKeys.lists()`, so a write shown in it shows on every page of the list.

## src/features/test-crud/search.ts
<!-- lines: all -->

### `import { z } from "zod"`

The list contract's builder, the param helpers, the slug pattern and the statuses. Nothing here pulls in the form's heavier validation.

### `The URL contract of Test CRUD's pages`

Why this file is separate from `schema.ts`: route files import it, and a route file's imports are in the JavaScript of every page (decision 0151).

### `The admin list's preferences key`

The name under which the user's page size, hidden columns and saved views for this table are kept.

### `export const TEST_CRUD_STATUS_FILTERS`

The status filter's choices: "all" and each status, and its type.

### `export const TEST_CRUD_PRICE_MAX`

The highest price a filter may ask for.

### `A tag in a filter`

The same limits as a stored tag, so a filter can't ask for a tag that couldn't exist.

### `/admin/test-crud: the search params`

The admin list's contract. A new filter is one more line in it, then its control and its condition in the repository.

### `export const testCrudList = listSchema({`

`listSchema` builds the URL's schema, the server function's strict input and their defaults from one description. It adds `q`, `page` and `pageSize` itself.

### `sorts: ["-updated"`

The sorts the URL may ask for; the first is the default. A leading `-` means descending. Then the filters, each a param helper with its own default and limits.

### `status: enumParam(`

One of the choices, "all" by default.

### `tags: arrayParam(`

Up to 10 tags, written in the URL as `?tags=a&tags=b`.

### `priceMin: numberParam`

The price range, each end optional.

### `from: dateParam()`

The published range, as calendar days.

### `hasImage: booleanParam()`

With images, without, or either when left out.

### `export type TestCrudSearch`

The URL's type and the input's type, read off the schemas.

### `The admin list ROUTE's search`

The page's address holds one more param than the list's input: `edit`, the item open in the edit dialog.

### `export const testCrudAdminRouteSearchSchema`

The list's search schema, extended.

### `edit: z.uuid()`

`.catch(undefined)` drops a bad value instead of failing the page: an edited link still opens the list.

### `// Public side (/dev/test-crud)`

The public pages' contract.

### `export const TEST_CRUD_PUBLIC_PAGE_SIZE`

The card grid's size.

### `/dev/test-crud's URL contract`

The public list: a search box, newest first.

### `export const testCrudPublicList = listSchema({`

One sort, no filters, one page size: the URL can't ask for anything else.

### `export const testCrudPublicSearchSchema`

The public route's schema, its types and its defaults.

### `The public list ROUTE's search`

Plus `view`, the item open in the quick-view dialog, a slug or nothing.

### `Slug route param`

The public item's path param: anything that isn't a slug can't be an item, so the route answers 404 without asking the server.

## src/features/test-crud/filters.tsx
<!-- lines: all -->

### `import { dayValue }`

The kit's filter controls, the chip builders, the money formatter, the labels and the contract's names.

### `The admin list's filter controls`

The controls inside the list's `<FilterBar>`. Each `name` is a param of the contract: the bar is a form, and these names are what it submits.

### `<SearchFilter`

The search box, `q`.

### `<SelectFilter`

The status, with a label for each choice in the user's language.

### `<MultiSelectFilter`

The tags, chosen from those in use.

### `// Keep selected tags listed`

A tag the URL asks for stays a choice even when no item uses it any more, so it can be unchecked.

### `<NumberRangeFilter`

The price range: two params, one control.

### `<DateRangeFilter`

The published range.

### `<BooleanFilter`

With images, without, or either.

### `const money =`

How a price reads in a chip, in the user's locale.

### `One chip per applied filter`

The chips under the bar. "Clear all" resets exactly the params these name.

### `textChip("q"`

The search.

### `choiceChip("status"`

The status, by its label.

### `eachChip("tags"`

One chip per tag, each removable on its own.

### `rangeChip(["priceMin"`

The price range, as money.

### `rangeChip(["from"`

The date range, as days.

### `flagChip("hasImage"`

With or without images.

## src/routes/_admin/admin/test-crud/route.tsx
<!-- lines: all -->

### `import { createFileRoute }`

The router's builder, the route guard, the breadcrumb helper and the messages.

### `// Section layout`

A file named `route.tsx` in a folder is the layout of every route in the folder.

### `export const Route = createFileRoute`

The path string is checked against the file's place: the router generator writes it, and a mismatch fails the type check.

### `beforeLoad:`

Every page of the section needs `test-crud:read`. Without it, the 403 page, before any of the section loads.

### `staticData:`

The breadcrumb's text, a message function called when the breadcrumb renders, in the user's language.

## src/routes/_admin/admin/test-crud/index.tsx
<!-- lines: all -->

### `import { createFileRoute }`

The list's component and its pending screen, the URL contract from `search.ts` (never `schema.ts` or `queries.ts`), the route helpers and the messages.

### `export const Route = createFileRoute`

The trailing slash makes this the folder's index: `/admin/test-crud` itself.

### `...listSearch(`

The search schema and a middleware that keeps default values out of links: `?page=1&sort=-updated` is just the list.

### `only opens a dialog: changing it`

`loaderDeps` says which search params the loader depends on. Leaving `edit` out means opening the dialog doesn't load the list again.

### `loader: async (route)`

The loader runs on the server for the first request and in the browser after that.

### `// On demand:`

The queries and their server functions load only when this page does, so other pages' JavaScript never carries them (decision 0194).

### `return listLoader(route, {`

The list for the URL's search, with the saved page size, awaited on entry and only started on a filter change.

### `also: (queryClient)`

The tag filter's options load beside the list.

### `head: titleHead`

The page's title. The admin layout already makes every admin page `noindex`.

### `pendingComponent:`

What shows while the loader waits, shaped like the list so nothing shifts when it arrives.

### `component: TestCrudList`

The page: one component from the feature.

## src/routes/_admin/admin/test-crud/new.tsx
<!-- lines: all -->

### `import { createFileRoute }`

The upload settings' loader, the guard, the page's component, the breadcrumb and title helpers.

### `export const Route = createFileRoute`

`/admin/test-crud/new`. It matches before `$id`, which only takes UUIDs anyway.

### `beforeLoad:`

Creating needs `test-crud:create`, more than the section's read.

### `// The form's image field`

The image field needs the upload settings (decision 0306): the loader reads them for this user before the page renders.

### `staticData:`

The breadcrumb, "New item".

### `head:`

The title.

### `component:`

The form on its page.

## src/routes/_admin/admin/test-crud/$id.tsx
<!-- lines: all -->

### `import { createFileRoute }`

The same as the new page, plus the editable item's loader, the id schema and the params parser.

### `export const Route = createFileRoute`

`$id` is a path parameter: `/admin/test-crud/<uuid>`.

### `// Only UUIDs match this route`

`params.parse` checks the parameter before anything loads; anything that isn't a UUID falls through to the 404 page without a round trip.

### `// Editing every item, or only`

Either update permission lets a user in; the loader then refuses an item they may not edit (decision 0444).

### `// Only what the breadcrumb needs`

The loader returns only the title; the item itself goes into the Query cache, where the page reads it.

### `// On demand:`

The queries and the upload settings' helper, loaded with this page only.

### `const [item] = await Promise.all([`

Two reads side by side.

### `loadEditableOr403(`

The item, or the 403 page when the server says this user may not edit it (`canEdit` is false), or the 404 page when it doesn't exist.

### `// The form's image field`

The upload settings, as on the new page.

### `return { title: item.title }`

The breadcrumb's text.

### `staticData:`

The breadcrumb reads the loader's title.

### `head:`

The title.

### `component:`

The form with the item.

## src/features/test-crud/components/test-crud-list.tsx
<!-- lines: all -->

### `import { getRouteApi, Link }`

The kit's list page and write hooks, the permission hook, the list hooks, the collection helpers, and the feature's own collection, columns, filters, keys, queries, schema and components.

### `const route = getRouteApi(`

The route's typed API without importing the route file, which would pull the route into this component's chunk.

### `/admin/test-crud: the reference list`

Publishing and deleting change the collection, so they show at once and roll back if refused. Deleting offers Undo instead of asking first.

### `export function TestCrudList()`

The page's one component.

### `only opens the dialog; the rest`

The search, split: `edit` for the dialog, the rest for the list.

### `const list = useListPage(`

The rows for the URL's search, from the cache the loader filled, with the busy flag and the pagination.

### `const { data: tags = [] }`

The tag filter's options, keeping the last answer while a new one loads.

### `const canEdit = useCanAny(`

Whether the user holds either edit permission, for the dialog below. This only hides; the server decides.

### `const collection = useCrudCollection(`

The list's rows as a collection.

### `const remove = useCrudMutation(`

The delete, through the one write hook. Afterwards every Test CRUD query reads again.

### `optimistic: (ids) => deleteRows`

The rows leave every list at once.

### `// No confirm:`

Instead of "Are you sure?", the toast offers Undo, and the delete is sent only when its window ends.

### `const setStatus = useCrudMutation(`

Publish and unpublish.

### `optimistic: ({ id, status }) =>`

The row's status changes at once; `updateRows` hands the row as a draft to change in place.

### `const publish = (row: TestCrudListItem)`

The button flips the status.

### `setStatus.mutate(`

The write, and a toast when the server confirms it.

### `onSuccess: () =>`

The toast's text says which way it went.

### `// Each action names its permission`

The two ways a row action is limited to those who may use it.

### `const rowActions = (row`

The actions of a row, built per row.

### `id: "edit-dialog"`

Edit in the dialog, hidden when the server said this user may not edit this row.

### `id: "edit",`

Edit on its own page, under the same condition.

### `id: "publish"`

Publish or unpublish: shown only to users with `test-crud:publish`.

### `return (`

The rest is the kit's list page, given what is Test CRUD's own.

### `<CrudListPage`

Title, filter bar, table, pagination, selection, bulk delete, export and saved views, laid out the same on every admin list.

### `title={m.test_crud_title()}`

The page's heading, its description, and the New button.

### `tableId={TEST_CRUD_TABLE_ID}`

Where the user's preferences for this table are kept.

### `list={list}`

The rows and the paging from `useListPage`, and the collection that shows optimistic changes.

### `columns={testCrudColumns}`

The columns, and how a row is named to a screen reader and in messages.

### /^\s*search=\{search\}$/

The current search, so the table's headers and the pagination can link to changed versions of it.

### `filters={{`

The filter controls, and the chips for the filters the URL applies.

### `rowActions={rowActions}`

Each row's menu.

### `remove={{`

Bulk and row delete: shown to users with either delete permission, allowed per row by `canDelete`, with Undo.

### `empty={{`

What the table says when there are no items at all, and when the filters match none.

### `exportName=`

The file name of the CSV export.

### `savedViews`

Users can name the current filters and sort, and come back to them.

### `data-testid=`

The end-to-end tests find the table by this.

### `{edit && canEdit ?`

The edit dialog, when the URL names an item and the user may edit. The address bar shows the item's own page meanwhile (a masked route).

## src/features/test-crud/columns.tsx
<!-- lines: all -->

### `import { ImageIcon }`

The kit's record link, status badge, table types and badge, the image component, the formatters, the messages and the labels.

### `The admin list's columns`

Sort names match the contract's sorts; a hideable column is in the Columns menu.

### `export const testCrudColumns`

An array of column definitions for the kit's `DataTable`, typed by the row.

### `id: "image"`

The cover. Its header is for screen readers only, it can be hidden, and its width is fixed.

### `row.image ? (`

A thumbnail from Cloudinary, lazy-loaded. The `alt` is empty: the title next to it already names the item.

### `) : (`

No image: a placeholder of the same size, so rows line up.

### `id: "title"`

The title, sortable, never hidden.

### `// The edit page for users who may edit`

A link to the edit page only where the server's `canEdit` allows it; otherwise plain text. The slug shows under the title.

### `csv: (row) => row.title`

What the CSV export writes for this column.

### `id: "status"`

A badge for the status, and its label in the export.

### `id: "price"`

The price, formatted in the user's locale, in figures that line up.

### `id: "tags"`

The tags as badges, and comma-separated in the export.

### `id: "updated"`

The last change, sortable.

### `// The server's time`

`serverOnly`: a row created optimistically has no server time yet, so the cell shows it as pending.

## src/features/test-crud/components/test-crud-form.tsx
<!-- lines: all -->

### `import { formOptions }`

TanStack Form, the router, the kit's form pieces and fields, the image field, the slug check, the permission hooks, the collection helpers, and the feature's own collection, keys, labels, draft row, queries and schemas.

### `The form's values for an item`

The form's options, outside the component so its sections can share them.

### `defaultValues: {`

An existing item's values, or a new item's empty ones.

### `images: (item?.images ?? [])`

Each image becomes the form's shape: id, alt text, and the picture as its preview.

### `} as TestCrudFormValues`

The cast tells TanStack Form the exact type of the values.

### `validators: formValidators(`

The form validates with the form schema, in the browser, before anything is sent.

### `Status, price, contact and tags`

A section of the form as a component of its own.

### `render: function DetailsSection`

`withForm` passes the form in, typed by the options above, so the fields' names are checked.

### `const statusOptions =`

The status choices, labelled in the user's language.

### `// Publishing takes its own permission`

The status field shows only to users who may publish. Without it, the server would refuse a save that publishes.

### `{canPublish ? (`

The status as radio buttons.

### `<form.AppField name="price">`

The price, in a currency field.

### `<form.AppField name="phone">`

The phone, with a country picker.

### `<form.AppField name="tags">`

The tags, typed and added one by one.

### `Create and edit form, built only from the reusable fields`

The form's contract: the same schema here and on the server, optimistic saves, and `key={crudFormKey(item)}` so a saved item's new version starts a fresh form.

### `export function TestCrudForm({`

The props: the item (or none for a new one), a rail beside the form, what to do after a save, a cancel for the dialog.

### `const navigate = useNavigate()`

To go back to the list after a save.

### `Image uploads in progress`

A ref, not state: whether an upload runs. Changing it shouldn't render anything.

### `const rows = useCrudCollection(`

The list's collection, for the optimistic row.

### `// A new row is the user's own`

What the user may do to a row they just created, until the server's row arrives.

### `const close = onSaved ??`

After a save: the caller's action, or back to the list.

### `const crud = useCrudForm({`

The save, read line by line in the lesson "A save, from the form to the row".

### `const form = useAppForm` to /^\s*return \($/

The form, from its options and the hook's props, and what the component renders.

### `<CrudForm form={form}`

The kit's form frame: the unsaved-changes guard, the error summary, the rail, Mod+S to save.

### `<FormSection title={m.test_crud_section_content()}`

The content section: title, slug, summary and body.

### `<form.AppField name="title">`

The title, at most 120 characters.

### `{/* New items: the slug follows`

The slug field.

### `validators={slugValidators({`

The slug's checks: its pattern, and whether it is free, asked of the server as the user types (debounced).

### `isAvailable: (slug) =>`

The server function that answers, told which item this is so its own slug counts as free.

### `<SlugField`

The field shows the address the slug makes.

### `linked={!item}`

For a new item the slug follows the title until the user edits it.

### `<form.AppField name="summary">`

The summary, with a character count.

### `<form.AppField name="body">`

The body, in the rich-text editor.

### `<FormSection title={m.test_crud_section_details()}`

The details section, the component above.

### `<FormSection title={m.test_crud_section_images()}`

The images section.

### `validators={{ onSubmit:`

Submitting while an upload runs shows a message asking to wait, instead of saving without the image.

### `<ImageGalleryField`

Uploads straight to Cloudinary, reorders, sets alt text; at most the shared maximum.

### `onBusyChange=`

The gallery says when an upload starts and ends.

### `<StickyFormBar`

The save bar, stuck to the bottom of the screen: Create or Save, and its pending label.

### `cancel={`

How to leave without saving.

### `onCancel ? (`

In the dialog, a button that closes it.

### `) : (`

On its page, a link back to the list.
