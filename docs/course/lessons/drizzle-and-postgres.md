# Drizzle and Postgres

Drizzle writes the tables in TypeScript and the queries as typed SQL; `pg` carries them to Postgres, and PGlite, Postgres compiled to WebAssembly, runs the tests and the offline dev server without one. This lesson reads the client every query goes through, and the part of Drizzle the code uses: the operators of a `where`, the column types of a table, and little else.

## What the code takes from Drizzle

<!-- table: imports:drizzle-orm -->

- **From `drizzle-orm`:** the operators (`eq`, `and`, `inArray`, `isNull`…) and `sql`, the template for what the operators don't say. A `sql` template is parameterized: `${value}` inside it is sent as a parameter, never pasted into the text.
- **From `drizzle-orm/pg-core`:** the table and its columns (`pgTable`, `text`, `timestamp`, `uuid`), its indexes and its `check` constraints.
- **Not imported:** Drizzle's relations are declared only on the auth tables, for Better Auth; the repositories write their joins, and the list's SQL is one shared module (`src/server/db/list.ts`, "A page of rows").
- **Two drivers:** `drizzle-orm/node-postgres` in the app, `drizzle-orm/pglite` in the tests and the harness, over the same tables and migrations.

## The client

<!-- code: src/server/db/client.ts#client -->

<!-- table: imports:pg -->

```quiz casing
Click the line that lets a table say `createdAt` while the column is `created_at`.
<!-- code: src/server/db/client.ts#client -->
answer: `export const db: Database = drizzle(`

`casing: "snake_case"` maps every name both ways; the tables and the migrations agree because `drizzle-kit` reads the same option.
```

```quiz retry
Why does `RetryingPool` try again to open a connection, but never a query?
- [ ] Queries are retried by Query in the browser instead
- [x] A query that failed may already have run, and running a write twice is a second write; a connection that wasn't opened did nothing
- [ ] Postgres refuses a retried query

That is why a create sends its own id and uses `insertOnce`: a retry from the browser is then harmless ("One write at a time, and the tries").
```

## PGlite

<!-- table: imports:@electric-sql/pglite -->

The server tests open a fresh PGlite with every migration applied ("Server code on PGlite"), the e2e harness serves one over the Postgres protocol, and `pnpm dev:offline` runs the app on one in memory. `drizzle-kit`, the migrations' tool, has no import: it is a command (`pnpm db:generate`, `db:migrate`).
