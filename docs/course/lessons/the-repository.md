# The repository

The repository is the only file that writes Test CRUD's SQL. Its functions take the database (or the service's transaction) as their first argument, read or write rows, and return DTOs. They know nothing of users or permissions: the service hands them what it decided.

## What a repository may do

A repository is built from the helpers in `src/server/db/crud.ts` and `src/server/db/list.ts`: `listPage` for a page of a list, `findOrThrow` for one row, `insertOnce` for a create that may be sent twice, `updateVersioned` for an edit that must not overwrite someone else's. Uniqueness is the database's job: it inserts, and maps the violation to a field error; it never checks first, because a check and an insert can race.

## The file

From the top: what every function shares (the images, the DTO mappers), the admin's reads, the writes, then the public reads, which only ever return published rows.

<!-- code: src/server/test-crud/repository.ts -->

## Tested on a real database

`tests/server/test-crud-repository.test.ts` runs these functions against PGlite, Postgres compiled to WebAssembly, with every migration applied. A test of a repository never mocks the database: the SQL is the thing under test.
