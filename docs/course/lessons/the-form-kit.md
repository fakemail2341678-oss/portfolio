# The form kit

A form here is TanStack Form with the kit's fields: `form.AppField` hands a field its state, and `field.TextField` draws the label, the input, the description and the errors, wired for a screen reader. "The form" lesson used them on Test CRUD; this one opens the kit (`src/components/forms/`): the hook that registers the fields, the shell every field sits in, the wiring that decides when an error shows, one field, and how the server's refusal reaches the fields.

## The hook

<!-- code: src/components/forms/use-app-form.ts -->

A feature's form rarely calls `useAppForm` itself: `useCrudForm` calls it with the feature's schema and its mutation, and adds the save, the stale version and the unsaved-changes guard (state.md, "Writes").

## The shell of a field

<!-- code: src/components/forms/field-shell.tsx -->

## When an error shows

<!-- code: src/components/forms/use-field-a11y.ts -->

```quiz error-timing
A user tabs into an empty required field, types nothing, and tabs out. What shows?
- [ ] Nothing until they press Save
- [x] The field's error, because the field was blurred
- [ ] The error, and the error summary at the top of the form

`formValidators` runs the schema on blur too, and `useFieldA11y` shows a field's errors once it was blurred or a submit was tried. The summary lists the errors only after a submit (`FormErrorSummary`), so tabbing through a form doesn't fill its top with messages.
```

## A field

<!-- code: src/components/forms/fields/text-fields.tsx#text -->

Every other field is built the same way: `FieldShell` and a control that spreads `control`, or, for a group of controls (radios, checkboxes), `useFieldA11y` with a `<fieldset>`. `/dev/examples/fields` shows the fields, and `/dev/examples/forms` a form whose server refuses a username (try "taken").

## The server's answer

<!-- code: src/components/forms/server-errors.ts -->

```quiz server-error-cleared
Click the line that removes the server's message from a field once the user edits it.
<!-- code: src/components/forms/server-errors.ts -->
answer: `errorMap: { ...meta.errorMap, onServer: undefined, onSubmit: undefined, onBlur: undefined },`

`useAppForm` runs `clearServerErrorOnChange` on every change. The server's "this slug is taken" no longer applies once the slug changed; the change validator has just checked the field again, so what it found is what shows.
```

The rest of the folder: `form-components.tsx` (`Form`, `SubmitButton`, `FormErrorSummary`), `StaleVersionAlert`, `UnsavedChangesGuard`, `CsvSource` (a CSV file read into rows to import), `PushSwitch` (a product's switch for push notifications), and the fields in `fields/`, from `SelectField` to the rich-text editor.
