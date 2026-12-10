# The repository's helpers

A repository is SQL only, and most of its SQL is the same few shapes: one row or NOT_FOUND, a page of a list, a create the browser may send twice, an edit that must not overwrite someone else's, a value that must be unique. Each is one helper in `src/server/db/crud.ts` and `list.ts`, so every feature answers the same way. "The repository" read Test CRUD's use of them; this lesson reads three of the helpers themselves (`listPage` and `insertOnce` were read in "A page, from the address to the HTML" and "A save, from the form to the row").

## One row, or NOT_FOUND

<!-- code: src/server/db/crud.ts#find -->

A row the caller may not see is NOT_FOUND as well, never FORBIDDEN: the answer doesn't tell a stranger that the row exists. The products resolve a row together with the caller's access for the same reason (database.md, "Repositories and services").

## An edit that started from a version

<!-- code: src/server/db/crud.ts#versioned -->

```quiz version-in-where
Click the line that makes two saves of the same version impossible to both succeed.
<!-- code: src/server/db/crud.ts#versioned -->
answer: `.where(and(eq(table.id, id), sameVersion(`

The version is checked in the UPDATE's own `where`, so the check and the write are one statement under the row's lock. The second save finds a newer `updated_at`, matches no row, and is told CONFLICT: the form asks to reload.
```

## Unique values: insert, then map

<!-- code: src/server/db/crud.ts#unique -->

```quiz check-first
Why does a repository never ask "is this slug free?" before inserting?
- [ ] It costs a second query
- [x] Two saves can both read "free" and both insert: only the database's unique constraint decides between them, so the code inserts and maps the violation
- [ ] Postgres has no way to answer the question

`isValueFree` exists for a form's hint while typing, never for the save. The save's answer comes from the constraint, as a CONFLICT on the field the form shows it under.
```

## And the rest

The others follow the same idea, each in one place: `saveVersioned` for a row with an integer `version`, `singletonRow` for a settings table's one row, `createdByOf` for the own-records check, `sqlRows` for a query the builder can't say (its rows parsed by a Zod schema, never cast), and `withAudit` for a change and its audit rows. The guide's table lists them with when to use each (database.md, "Repositories and services").
