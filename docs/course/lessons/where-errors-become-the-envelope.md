# Where every error becomes the envelope

A service throws an `AppError` on purpose, but Postgres, Zod, another service or a bug throw what they throw. None of it may reach the browser as it is: a stack or a constraint's name tells an attacker about the server, and a raw 500 tells the page nothing. This lesson follows a thrown value to the one place it becomes the envelope.

## Around every server function

A global middleware (registered in `src/start.ts`) wraps every server function:

<!-- code: src/middleware/errors.ts -->

Server routes get the same treatment inside `defineApiRoute`, through the same mapper, so a function and a route answer a given failure the same way.

## What a thrown value stands for

<!-- code: src/server/http/errors.ts#to-app-error -->

## What Postgres says, and what the browser gets

A repository maps the unique constraints it knows onto form fields first (`uniqueViolation`, so a taken slug is an error on the slug field). Whatever is left goes through this table of SQLSTATE codes:

<!-- code: src/server/http/errors.ts#database -->

```quiz unique-violation
A repository forgot to map a unique constraint, and Postgres refuses an insert with SQLSTATE 23505. Click the line that says what the browser gets.
<!-- code: src/server/http/errors.ts#database -->
answer: `A row with this value exists`

A unique violation is a CONFLICT (409), never a 500: a user can cause it by typing a value that is taken, so it is a refusal, not a bug. The message names no constraint; the `mapped error` log line keeps the database's own words.
```

## Logged once, sent safely

<!-- code: src/server/http/errors.ts#envelope -->

Each failure leaves one log line, at the level it deserves: a bug at `error` with its stack (and to Sentry), a mapped error at `warn` with its cause chain, and a refusal the code meant only in the function's own `server-fn` line.

## Checked by tests

`tests/server/functions-contract.test.ts` runs every function's middleware chain and checks each refusal arrives in the envelope with the request's id. `tests/server/functions-fuzz.test.ts` (`pnpm test:fuzz`) calls every handler with hostile input and fails on any INTERNAL or bare error: it found the NUL character the database table now maps.
