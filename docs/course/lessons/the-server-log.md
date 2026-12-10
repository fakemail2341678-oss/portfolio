# The server's log

The server writes one JSON line per event, through one function, `log(level, msg, fields)` in `src/server/log.ts` (decisions 0123, 0300). Biome's `noConsole` refuses `console.*` anywhere else in server code, so every line has the same first fields and passes the same redaction, and a log drain can index all of it.

## What a line never holds

A field is written as `[redacted]` when its name looks like a secret, and every string loses what looks like one:

<!-- code: src/server/log.ts#scrubs -->

So a caller can log an object it was given (a request's input, an error from a service) without checking it first. The reverse doesn't hold: a field named `…Token` is dropped whatever it holds, so an id goes in a field named like an id (observability.md, "Pitfalls already solved").

```quiz email-in-a-line
A line is logged with `{ invitee: "maya.sharma@example.com" }`. What does the log hold?
- [ ] The address as it is: `invitee` isn't a secret's name
- [x] `m***@example.com`: an address keeps its first letter and its domain
- [ ] `[redacted]`

Enough to recognise whose it was in a support case, not enough to write to. The name only decides whether the whole field goes; the string is scrubbed whatever its field is called.
```

## The line

<!-- code: src/server/log.ts#log -->

```quiz who-asked
Click the line that puts the signed-in user's id on every line of a request, though no caller passes it.
<!-- code: src/server/log.ts#log -->
answer: `...(request?.userId ?`

`currentRequest()` reads the request's scope ("One request, one id"): the session's resolver says who the request is from once it knows, and every line after that carries it.
```

## An error in a line

<!-- code: src/server/log.ts#error-fields -->

An expected failure (a refused call, a service that is down) is logged without its stack; a bug with it. The error mapper does that for every server function and route: a mapped error is one `mapped error` line at `warn`, an unexpected one an `unexpected error` line at `error` ("Where every error becomes the envelope").

## The lines a request leaves

`server-fn` for each server-function call, `api-route` for each server route, `outbound` for each call to another service, `cron` for each job and `cron step failed` for each failing step, `slow request` past `SLOW_REQUEST_MS`, `authz.denied` for each refusal of a permission. The full list, with their fields, is observability.md, "Logs".
