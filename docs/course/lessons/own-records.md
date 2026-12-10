# Only your own records

A role can hold a write on every record of a feature, or only on the records its holder created (decision 0444). Test CRUD has `test-crud:update-own` and `test-crud:delete-own` beside `update` and `delete`, and `pnpm new:feature` gives every new feature the same pair. Reading stays whole: someone with only the `-own` permissions sees every item and changes their own.

## The scope, on both sides

One constant in the feature's `schema.ts` names the pair for each write, and the server and the UI both read it:

<!-- code: src/lib/crud/access.ts -->

## On the server

The function's guard is `requireAnyPermission("test-crud:update", "test-crud:update-own")`, so either lets the call in ("Who may call"). Which records it may touch is a question for the service, inside the write's transaction:

<!-- code: src/server/rbac/own.ts -->

Test CRUD's service calls it before each write: `assertOwnRecords(actor, TEST_CRUD_SCOPES.edit, () => repo.testCrudCreators(tx, [id]))`, where the repository's `testCrudCreators` wraps `createdByOf` (`src/server/db/crud.ts`).

```quiz one-strangers-row
A user holding only `test-crud:delete-own` selects ten items in the list, one of them someone else's, and deletes them. What happens?
- [ ] The nine that are theirs are deleted, the tenth is skipped
- [x] Nothing is deleted: the call is FORBIDDEN, with a message for the toast
- [ ] All ten are deleted: the guard let the call in

`assertOwnRecords` counts the records that aren't the actor's and refuses the whole call when there is one. The list rarely sends it: each row carries `canDelete`, and "Delete selected" sends only the rows it allows.
```

```quiz reads-nothing-with-all
Click the line that sends no query when the user holds the whole permission.
<!-- code: src/server/rbac/own.ts -->
answer: `if (actor.isAdmin || actor.permissions.includes(scope.all)) return;`

The creators are read only for someone who holds the `own` permission alone: for everyone else the answer is already known, and `creators` is a function so that it is never called.
```

## What a row says

Every list row and detail carries `canEdit` and `canDelete`, worked out on the server by `recordAccess`. The list follows them: the record's link is a plain name where `canEdit` is false, the row's Edit action is hidden, and `CrudListPage`'s delete takes `can: (row) => row.canDelete`. The page and the dialog that need either permission ask `useCanAny`, and the edit route's loader answers 403 for someone else's record (`loadEditableOr403`).
