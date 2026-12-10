# The form

The create and edit form is the last file of Test CRUD, and the one with the most moving parts: fields built from the kit, a slug checked while you type, images uploaded before the save, and a save that shows in the list before the server answers. The lesson "A save, from the form to the row" followed that save to the database; this one reads the whole file.

## The file

<!-- code: src/features/test-crud/components/test-crud-form.tsx -->

## What the form doesn't do

The form never calls a server function for its save, never shows a toast, never catches an error: `useCrudForm` does all of that the same way for every form in the repository. What is left in the feature's file is what is particular to Test CRUD: its fields, its sections, and how a new row looks in the list before the server has it.

That is the end of the module. You have read every file a feature is made of; the documentation's "Build a feature" lesson shows the same files from `pnpm new:feature`, ready to change into a feature of your own.
