# Over HTTP: the api suite

The other suites call the code in process. `pnpm test:api` calls the production build over HTTP, as a browser or an attacker would, and checks what only the built server shows: the CSRF check, the method, the security headers, the request id, and that no answer leaks a stack or SQL. This lesson reads the project, the setup that signs its callers in, the checks every answer must pass, and the test that calls every server function.

## The project

<!-- code: vitest.config.ts#api -->

## Signed in before the first test

<!-- code: tests/setup/api.ts -->

## What every answer owes a caller

<!-- code: tests/utils/api-contract.ts -->

## Every server function, called

Above this part the file says how a call is sent (`call`: the payload encoded as Start's client encodes it, the function's id hashed as the build names it) and how a refusal is read from the envelope (`envelopeProblem`).

<!-- code: tests/api/functions-http.test.ts#every -->

```quiz csrf-line
Click the line that checks a call without a same-site signal is refused.
<!-- code: tests/api/functions-http.test.ts#every -->
answer: `answer.response.status === 403`

Each of the three calls is the admin's, so only the missing or foreign origin can explain a refusal: the check is the CSRF guard's, not the session's.
```

```quiz why-http
The contract test in `tests/server` already calls every function's middleware with no session, a guest and bad input. What does this suite add?
- [ ] Nothing: it runs the same checks again in another project
- [x] What exists only in the built server: the CSRF check on `Sec-Fetch-Site` and `Origin`, the 405 for the wrong method, the security headers and request id on the wire, and bodies with no stack or SQL
- [ ] The tests of the server functions' handlers

The two meet in the middle: the in-process test is fast and runs on every change; this one needs the harness and runs as G33.
```

## Writing one

- **A new server function needs nothing here:** the suite reads every function from `src/functions` and its guards from the source, so it is called by being there.
- **A new server route** gets its row in `tests/api/routes-http.test.ts`: its secret, method, auth, origin, body limit and rate limit.
- **Every answer** goes through `headerProblems` and `leakProblems` (`tests/utils/api-contract.ts`); a check of your own collects problems and asserts `toEqual([])` once, so one run names them all.
- **Call with `apiFetch`:** it never follows a redirect, and gives up after 30 s.
- **Run it:** `pnpm gates --only=G33` builds and starts the harness; by hand, `node e2e/harness/server.ts` in another terminal, then `pnpm test:api`. A harness serving an older build is refused; `E2E_SKIP_BUILD=1` takes it anyway.
