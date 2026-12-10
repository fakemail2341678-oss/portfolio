# The write hook

`useCrudMutation` is the one way to write (CLAUDE.md, MUST 5): the feature's `mutationOptions` from `queries.ts` run through the engine of the last two lessons. A form writes through `useCrudForm`, which calls this hook. This lesson reads the hook whole: what a caller passes, how it sends, and what each ending shows.

## What a write adds

<!-- code: src/components/crud/use-crud-mutation.ts#options -->

Test CRUD's list passes these for its delete (`invalidate: [testCrudKeys.all]`, `optimistic` with `deleteRows`, and `undo`), and its form, through `useCrudForm`, for a create and an edit with `onFailure` showing the server's field errors.

## The hook

<!-- code: src/components/crud/use-crud-mutation.ts#hook -->

Follow one optimistic edit through it. The change shows (`openChange`) and its rows say "saving". `send` waits for the row's earlier writes, chains the version, and sends with tries. On success it reads the lists again while still holding the row, and only then keeps the change, so the rows go from the predicted values to the server's without flicking back. On a refusal the change is undone, the lists are read again, and `onError` shows a toast, or the form shows its fields.

```quiz refresh-before-keep
Click the line that waits for the server's rows before the shown change is dropped.
<!-- code: src/components/crud/use-crud-mutation.ts#hook -->
answer: `const data = await send(`

`send` returns only after `refresh()`, the lists read again, has finished (inside the lock, decision 0305). `change?.keep()` runs after it, so when the optimistic change goes, the server's rows are already in the collection.
```

## Undo, and "Not saved"

<!-- code: src/components/crud/use-crud-mutation.ts#endings -->

A delete shows at once with an Undo toast and is sent five seconds later, or as the page is left. A write whose last try failed holds its rows until the user picks Retry or Discard, on the row or in the toast. `/dev/examples/optimistic` shows every ending, with a server you can make refuse or fail.
