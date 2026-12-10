# One request, one id

Every request gets an id the moment the server sees it. The response carries it as `x-request-id`, every log line of the request has it, so does the error the page shows ("Reference") and the Sentry event of a failure. A support report, a header or an audit row then leads to everything else that request did.

## The request's scope

The server entry and every server route open the scope, and the code inside reads it without passing anything along: Node's `AsyncLocalStorage` follows the request through every `await`.

<!-- code: src/server/http/request-scope.ts#run -->

```quiz incoming-id
A client sends its own `x-request-id: abc` header. What id does the request get?
- [ ] `abc`, so the client's logs and the server's match
- [x] A new UUID: an incoming id is client input, and a client could make its requests look like someone else's
- [ ] `abc`, after checking it is a UUID

The scope always makes its own (`createId`). The id goes back in the response, so a client that wants to match its logs reads it from there.
```

## On Sentry's events

`src/server.ts` imports this file before anything else, so Sentry sees everything after it; without a DSN it does nothing:

<!-- code: src/sentry.server.ts -->

Expected errors (an `AppError` below 500) are dropped before they leave, and every URL in an event, a span or a breadcrumb is cut to its path, since a reset link's token is in its query (decision 0354).

## What nothing caught

An error a request handles goes through the error mapper. One that escapes (a promise nobody awaited, failing after its request was answered) would leave one unreadable line, or none:

<!-- code: src/server/plugins/process-errors.ts -->

```quiz no-route-404
Someone requests `/wp-login.php`, a path with no route. Does `process-errors.ts` log it?
- [ ] Yes, as an `unhandled error`
- [x] No: Nitro raises a 404 for it, and a status below 500 is an answer, not a failure
- [ ] Only when Sentry is configured

The log would otherwise fill with every scanner's guesses. The 404 page is the answer the visitor gets.
```

## The browser's errors

With Sentry configured, the browser sends its errors there. Without it, an uncaught error is posted to `/api/client-errors`, at most five a page, and becomes a `client error` line with the request id of the call that failed, if one did ("Analytics and errors, by consent").
