# The same tests on Postgres

PGlite is Postgres, but not the Postgres production runs: another version, another driver, another way to sort text. `pnpm test:postgres` runs every server test once more on Postgres 17 in Docker, with no change to the tests. This lesson reads the project, the setup that starts the server and migrates a template, how `createTestDb` picks its database, and what a test must do to hold on both.

## The project

<!-- code: vitest.config.ts#postgres -->

## A server in Docker, migrated once

<!-- code: tests/setup/postgres.ts -->

## A database of its own for each file

<!-- code: tests/utils/test-postgres.ts -->

```quiz copy-template
Click the line that gives a test file a database of its own, with every migration already applied.
<!-- code: tests/utils/test-postgres.ts -->
answer: `create database`

Copying a template is a file copy inside Postgres: far faster than running the migrations again, and each file's rows stay its own.
```

## One function, two databases

`createTestDb` doesn't know which project runs it: it asks `openDatabase`, which looks for what the Postgres setup provided.

<!-- code: tests/utils/test-db.ts#open -->

```quiz collation
A test expects rows ordered by title and passes on PGlite, but fails under `pnpm test:postgres`. What is the likely cause?
- [ ] Postgres returns rows in a random order without `order by`
- [x] The two sort text differently: PGlite by byte (the C collation), Postgres by language rules (en_US.utf8), so "a" and "B" swap
- [ ] node-postgres reverses the rows

Write an expected order that holds under both: titles that sort the same either way, or the order computed with the same rules the database uses.
```

## Writing a test that holds on both

- **Cast what the drivers read differently** in raw SQL: a `bigint` to `::int` (node-postgres gives a string, PGlite a number) and a date to `::text`.
- **Expect an order of text** that holds under both collations.
- **Count queries the code writes:** the logger leaves out `begin`, `commit` and savepoints, which node-postgres logs and PGlite doesn't, so a budget means the same on both.
- **Use the test database's handles,** not a driver of your own: `testDb.db`, `testDb.client` (`query`, `exec`) and `testDb.dbWith(logger)` work on both.
- **A migration's own test** takes `createEmptyDb()` and runs `migrate(folder)` itself, on PGlite or on an empty Postgres database.
- **Run it:** `pnpm gates --only=G34` starts Docker Desktop and stops it after; with Docker already running, `pnpm test:postgres`.
