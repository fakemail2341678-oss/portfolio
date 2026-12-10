# The page's frame

Every page starts the same way: a `<Page>` for the `<main>` landmark and its width, a `<PageHeader>` for the one `<h1>`, then a layout for what comes under it. This lesson reads those three files (`src/components/page/`): the frame every list, detail and settings page in this repository is drawn in, and the empty state a list shows when it has no rows.

## The page and its header

<!-- code: src/components/page/page.tsx -->

Test CRUD's edit page is the whole pattern in four lines: `<Page width="full">`, `<PageHeader title={m.test_crud_edit_title()} />`, then the form. The admin topbar shows the breadcrumbs, so the header holds only the title; a public page renders `<Breadcrumbs />` above it.

```quiz page-width
An admin page needs a narrower column for a long form. What does the standard ask for?
- [ ] `<Page width="narrow">`, since the auth pages use it
- [ ] A `max-w-3xl` class on the page's `className`
- [x] `<Page width="full">` laid out by `FormLayout`, a reading measure only on the block of text

An app or admin page is always `full` and lays its content out with the kit's layouts (decision 0309). Another width needs a `// width: <reason>` comment, and `pnpm standard` fails the page without one.
```

## Layouts for what comes under it

<!-- code: src/components/page/layouts.tsx -->

`FormLayout` (`form-layout.tsx`) is the fourth: a form beside a rail of what the record is (its status, its dates), the shape `CrudForm` takes with `rail`. The list's layout is `CrudListPage`, in `src/components/crud`, the next part of the kit.

## When there is nothing to show

<!-- code: src/components/page/empty-state.tsx -->

A list passes it as `DataTable`'s `empty`, picking the variant from whether a filter is on: `no-matches` with a `<ClearFiltersButton>`, otherwise `empty` with the button that creates the first row. The rest of the folder is small: `PageSection` (a titled block of a page), `PageTabs` (a section's sub-pages under the header), `StatGrid` (a dashboard's row of numbers), `SwitchCard` and `ActionCard` (one setting each), and the skeletons a route's `pendingComponent` draws in the page's own shape, so nothing moves when the data arrives. `/dev/examples/components` shows each.
