# Dialogs

Two kinds of dialog come back on page after page: "Are you sure?" before something that can't be taken back, and a short form that opens over a list. `src/components/dialogs/` has one way to do each. The confirm is a promise, so the page that asks keeps no dialog state; the form dialog brings the frame every form needs (the error summary, Submit and Cancel, a question before throwing edits away). This lesson reads both.

## A confirm as a promise

<!-- code: src/components/dialogs/use-confirm.ts -->

<!-- code: src/components/dialogs/confirm.tsx -->

`CrudListPage` asks before a delete that has no Undo: `const confirmed = await confirm({ destructive: true, title, description, confirmLabel: m.crud_delete() })`, then `if (!confirmed) return;`. The question and its answer sit in the function that deletes, with no `open` state and no handler to wire. A delete with Undo asks nothing: the row goes at once, and the toast's Undo is the way back.

```quiz confirm-twice
A page calls `confirm()` while another confirm is still open. What happens?
- [ ] The second waits until the first is answered
- [x] The first resolves to `false`, and the dialog shows the second
- [ ] The call throws

`confirm` resolves the pending promise with `false` before it stores the new one: one dialog, one question, and the first caller goes on as if the user had cancelled.
```

## A form in a dialog

<!-- code: src/components/dialogs/form-dialog.tsx#guard -->

<!-- code: src/components/dialogs/form-dialog.tsx#dialog -->

`FormSheet` is the same with a sheet from the side, for a longer form beside the list it edits. A form in either is an ordinary `useCrudForm`, rendered inside its `form.AppForm`. `QueryDialog` is the third: a dialog about one record that reads it when it opens, for a list whose edit is a URL state (`?edit=<id>`, search-filters-masking.md). `ShortcutsDialog` lists the page's keys.
