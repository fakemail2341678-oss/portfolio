# A list page, assembled once

Every admin list in this repository is the same page: a header, a filter bar, a table with row and bulk actions, pagination, an empty state, and deleting with a question or an Undo. `CrudListPage` in `src/components/crud/` puts it together once, and a feature hands it only what is its own: the columns, the filters, the texts. This lesson reads how it does that, and the two small parts a list's first column and header use: `RecordLink` and `NewButton`.

## Live rows or the server's

<!-- code: src/components/crud/crud-list-page.tsx#entry -->

The Test CRUD list (the lesson "The list page") passes its collection, so its rows are live: a save shows in the list before the server answers.

## Deleting

<!-- code: src/components/crud/crud-list-page.tsx#remove -->

<!-- code: src/components/crud/crud-list-page.tsx#delete -->

```quiz delete-undo
A list passes `remove` with `undo: true`. What does a click on a row's Delete do?
- [ ] Asks "Are you sure?", then deletes and offers Undo
- [x] Deletes at once, and the write's toast offers Undo
- [ ] Waits five seconds, then asks

With `undo`, `askDelete` skips the confirm: the rows leave at once, and the write's own toast (`undoToast`) takes them back. A question is for a delete that can't be undone.
```

## The page it draws

<!-- code: src/components/crud/crud-list-page.tsx#render -->

`CrudListPending` (the file's last export) draws the same header over the same skeleton: a list route's `pendingComponent`, so a slow load shows the frame it will fill.

## The list's keys

<!-- code: src/components/crud/crud-list-page.tsx#shortcuts -->

```quiz key-delete
Click the line that keeps Mod+Backspace unbound on a list where no row may be deleted.
<!-- code: src/components/crud/crud-list-page.tsx#shortcuts -->
answer: `delete: rows?.some(deletable)`

A job set to `undefined` is not bound, and the shortcuts dialog doesn't list it: a key that does nothing is never offered.
```

## The first column and the header's button

<!-- code: src/components/crud/record-link.tsx -->

<!-- code: src/components/crud/new-button.tsx -->

```quiz record-link-props
A column passes `<RecordLink link={…} permission="test-crud:update" allowed={row.canEdit}>`. What happens?
- [ ] Both must allow, so the link shows only when both do
- [ ] `allowed` wins
- [x] The type check fails

The props are a union whose sides forbid each other's prop (`?: never`): one way of saying who may open the record, never two.
```
