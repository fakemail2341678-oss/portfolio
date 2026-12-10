# A form, assembled once

A create or edit form has the same work around its fields every time: send the save, put the server's field errors on their fields, notice that someone else saved first, ask before throwing edits away, toast, refresh the lists. `useCrudForm` does all of it, and `CrudForm` draws the frame. The fields stay the feature's own `useAppForm`, so their types are exact. This lesson reads the save that waits, the save that doesn't, and the marks a row carries while its write is out.

## The save

<!-- code: src/components/crud/use-crud-form.tsx#submit -->

The Test CRUD form (the lesson "The form") calls it with `toTestCrudInput` as `toInput`, the feature's two mutations, `invalidate: [testCrudKeys.all]`, its record's query as `reload`, and `optimistic`, then spreads `crud.formProps` into its `useAppForm`.

```quiz save-order
On a save that waits, which comes first?
- [ ] Invalidating the lists, then leaving the form
- [x] Leaving the form, then invalidating the lists
- [ ] Both at once

`onSaved` runs first: the edit page's own query has no page left to show it, so invalidating doesn't refetch it for nothing.
```

## What the feature gets back

<!-- code: src/components/crud/use-crud-form.tsx#result -->

## A refusal after the form closed

An optimistic save closes the form at once. When the server refuses it a moment later, the user must not lose what they typed:

<!-- code: src/components/crud/use-crud-form.tsx#give-back -->

```quiz give-back-line
Click the line that sends the user back to the form that was refused.
<!-- code: src/components/crud/use-crud-form.tsx#give-back -->
answer: `void router.navigate({ href: call.href });`

`returned.set` keeps the values and the error under that address, and the form that opens there reads them back.
```

## The frame

<!-- code: src/components/crud/use-crud-form.tsx#crud-form -->

## A row's write state, and Undo

<!-- code: src/components/crud/write-mark.tsx -->

<!-- code: src/components/crud/undo-toast.ts -->

`useCrudMutation` (the lesson "The write hook") is what calls `undoToast` for a held delete; a feature calls it for an undo of its own, such as a restore.
