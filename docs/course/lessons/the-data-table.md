# The table

`DataTable` (`src/components/data-table/`) draws every list's rows: Test CRUD's admin list, the users, the audit log. It is built on TanStack Table in manual mode, because the server already did the work a table library usually does in the browser: it sorted, filtered and cut the page. What is left for the table is what the user sees: which columns show, which rows are selected, which column stays put on a phone. This lesson reads how a column is declared, how the table is set up, the sort link in a header, the keys that move between rows, and the row's actions.

## A column

<!-- code: src/components/data-table/data-table.tsx#column -->

A feature declares its columns once, in `columns.tsx` (Test CRUD's are in "The list page"), and the list passes them with the rows from the loader.

## The table's state

<!-- code: src/components/data-table/data-table.tsx#table -->

```quiz table-sorting
Where does the table's sort order come from?
- [ ] TanStack Table's sorting state, changed when a header is clicked
- [x] The URL's `?sort=`, passed in as `sort`; the table only shows it
- [ ] The preferences cookie, like the hidden columns

`manualSorting: true` and `sorting` built from the `sort` prop: the table never sorts rows itself. A header is a link to the same page with another `?sort=`, so the server sorts, and the order survives a reload, a shared link and a page without JavaScript.
```

## A header that sorts

<!-- code: src/components/data-table/header-cell.tsx -->

## Up and Down between rows

<!-- code: src/components/data-table/row-keys.ts -->

The table passes `moveBetweenRows` as its `onKeyDown`, so one listener serves every row. `CrudListPage` binds the key map's next and previous (J and K) to `focusAdjacentRow` through `useActionShortcuts`, and they show in the shortcuts dialog with the rest of the list's keys.

```quiz row-keys-skip
Click the line that leaves a key alone when the focus is in a text field or on a menu button.
<!-- code: src/components/data-table/row-keys.ts -->
answer: `if (target.closest(ownKeys)) {`

A text field needs Home and End to move its caret, and a menu button opens its menu on Down. The handler returns before it moves anything, and the browser does what the control expects.
```

## A row's actions

<!-- code: src/components/data-table/row-actions.tsx -->

<!-- code: src/components/data-table/use-permitted-actions.ts -->

The rest of the folder: `saved-views.tsx` (the Views menu, named searches kept in the browser or in a store the page passes), `data-table-skeleton.tsx` (the table's pending shape) and `index.ts`, the one import path a feature uses. `/dev/examples/data-table` shows a table with every part switched on.
