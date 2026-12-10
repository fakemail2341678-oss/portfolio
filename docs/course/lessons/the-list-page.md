# The list page

The admin list is one component built on the kit: `CrudListPage` lays out the title, the filter bar, the table, the pagination and the bulk actions, and Test CRUD only says what is particular to it. This lesson reads the component, then the columns it passes to the table.

## The component

<!-- code: src/features/test-crud/components/test-crud-list.tsx -->

The row actions show the two ways a permission reaches the screen: an action that names its permission is shown only to users who hold it, and an action whose answer depends on the row reads the row's own `canEdit`, which the server worked out. Either way the server checks again.

## The columns

Each column is an object: an id, a header, how its cell renders, and optionally how it sorts, whether it can be hidden and what it writes to a CSV export.

<!-- code: src/features/test-crud/columns.tsx -->

Headers are message functions (`m.test_crud_col_title`), not strings: the table calls them while it renders, so each request gets its own language. A string made at the top of a module would freeze the language of the first request the server saw.
