# Errors

A refusal is an `AppError` with a code (`VALIDATION`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, …) and the HTTP status that goes with it; the UI shows it through the write hook, the form's fields, or the router's `ErrorPage`. A broken invariant is `internalError(message)`. A server route is `defineApiRoute` or `defineCron`, a call to another service `createOutbound`. Log with `log()`: each line carries the request id and the user, and secrets are redacted. Read `docs/guides/routing-data.md` and `docs/guides/observability.md`; `/dev/examples/errors` shows every failure page.
