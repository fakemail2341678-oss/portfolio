# Server code on PGlite

The `server` project tests repositories, services, middleware and routes against a real Postgres: PGlite, Postgres compiled to WebAssembly, running inside the test's own process. This lesson reads the project, the setup that migrates one database for the whole run, `createTestDb` and the helpers a server test uses, then Test CRUD's service test, which calls the service as a server function would.

## The project

<!-- code: vitest.config.ts#wasm-pool -->

<!-- code: vitest.config.ts#server -->

## One migrated database for the run

<!-- code: tests/setup/pglite.ts -->

```quiz snapshot-reuse
The second `pnpm test` of the day starts its server files faster than the first. Why?
- [ ] PGlite keeps its databases in memory between runs
- [x] The migrated data directory is kept in `node_modules/.cache`, named by a hash of the migrations and PGlite's version; the run loads it instead of running initdb and every migration again
- [ ] Vitest caches the results of the server tests

A new migration changes the hash, so the next run builds a new snapshot; the old one is never loaded again.
```

## A database for each file

`createTestDb` loads that snapshot into a PGlite of the file's own: the committed schema and one admin user.

<!-- code: tests/utils/test-db.ts#create -->

Between tests the file calls `reset()`:

<!-- code: tests/utils/test-db.ts#reset -->

A list's queries are counted, so a list that reads its related rows once per row fails a budget before it is slow:

<!-- code: tests/utils/test-db.ts#budget -->

## How a call ended

A refusal is an `AppError` with a code. Two helpers say how a call ended, and fail the test on anything that is not an `AppError`:

<!-- code: tests/utils/outcome.ts -->

## A service test

The top of Test CRUD's service test: one database for the file, the same rows before every test, and the services a call gets.

<!-- code: tests/server/test-crud-service.test.ts#setup -->

```quiz reset-each
Click the line that gives every test the same database to start from.
<!-- code: tests/server/test-crud-service.test.ts#setup -->
answer: `await testDb.reset();`

`beforeAll` makes the database once for the file; `reset()` empties it and adds the admin back before each test, in about 5 ms, so no test sees another's rows.
```

Then a test calls the service with those services, as the server function's handler would, and checks what it returns and what it refuses:

<!-- code: tests/server/test-crud-service.test.ts#test -->

## Writing one

- **Where:** `tests/server/<subject>[-<topic>].test.ts`.
- **One database per file:** `createTestDb()` in `beforeAll` (give it 60 s: the first file of a worker loads the snapshot), `close()` in `afterAll`, `reset()` in `beforeEach`. Never create a PGlite and migrate in a test file.
- **Fixtures every test needs** (another user, a role) go in `createTestDb`'s second argument, which runs again after each reset. Fixtures that take many service calls: build once, `snapshot()`, then `restore()` between tests.
- **Call the service, not the server function:** a server function runs only inside Start. Its guard is checked elsewhere (`functions-guards.test.ts`, the contract test), so here the services carry the actor the case needs (`{ db, actor, imageStore }`).
- **A refusal is asserted by its code:** `rejects.toMatchObject({ code: "NOT_FOUND" })`, or `code(promise)` and `reason(promise)` in a matrix.
- **A list gets a budget:** `expectQueries(testDb, n, work)`, its number in `tests/server/db-budgets.test.ts`.
- **A product's case** sits between its layer's markers, so the test still passes after `pnpm strip-demo`.
- The same file runs on real Postgres too; the next lesson says what that asks of it.
