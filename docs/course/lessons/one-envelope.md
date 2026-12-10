# One envelope for every error

Every failure the server answers has the same shape, whether a server function or a server route sent it: a code, an optional reason, a message for developers, field errors for a form, and the request's id (decision 0300). This lesson reads that shape in `src/lib/errors.ts`, the one file of errors the server and the browser share.

## Eleven codes

A refusal is one of eleven codes, each with the HTTP status it answers with:

<!-- code: src/lib/errors.ts#codes -->

The browser never gets text to show: it picks a localized message by the code (`errorMessage`, in `src/components/errors/error-page.tsx`), or shows the form's own message when the server sent one.

## The class

<!-- code: src/lib/errors.ts#app-error -->

A server function's error crosses the wire as an `AppError` and arrives as one: the class is rebuilt in the browser, so the code there can write `error instanceof AppError` and branch on `error.code`.

## The helpers

<!-- code: src/lib/errors.ts#helpers -->

```quiz timeout-is-unknown
A save answers TIMEOUT (504). What does `isRefusal(error)` return, and what should the page do?
- [ ] `true`: the server refused, so roll the row back and say why
- [x] `false`: the save may have happened, so keep the row and offer to retry
- [ ] `false`: a timeout is not an `AppError`

Only a status under 500 is a refusal, where the same call would fail again. A 5xx, a timeout included, is an unknown outcome: the server gave up waiting for its own work, which may still have finished. A create is safe to send again because the browser made its id (state.md, "Writes").
```

## Which helper to throw

- **A rule the user broke:** `ruleError(code, devMessage, m.key())`, with the message the form shows.
- **A row that isn't there, or isn't the caller's to see:** `notFound(what)` from `src/server/db/crud.ts`.
- **An edit that started from an older version:** `staleError(what)` from `src/lib/concurrency.ts`, a CONFLICT with `reason: "stale"`.
- **Something that can't happen, happened:** `internalError(message)`. Never `throw new Error(…)`: the standard's `bare-error` rule refuses it in server code.
