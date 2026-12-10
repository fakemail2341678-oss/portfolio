# A server route

Some callers can't use a server function: an uptime monitor wants `GET /api/health`, a host's scheduler calls a URL, a browser asks for a web manifest. For them the server has routes outside the page tree, and every one of them is written with `defineApiRoute` (decision 0300). The standard's `server-route` rule refuses a route written any other way.

## The smallest route

A Start route under `src/routes/api`, with no page, only a handler:

<!-- code: src/routes/api/health.ts -->

A Nitro route in `src/server/routes` is the same call, exported with `.nitro` instead of `.handlers`; the next lesson's job is one.

## What `defineApiRoute` does, in order

A route only says what it accepts: its methods, who may call it, its limits. The checks run in a fixed order, cheapest and most telling first:

<!-- code: src/server/http/api-route.ts#define -->

The options a route can set: `methods`, `auth` (`"public"`, `"optional"`, `"session"` with guests, `"user"` for an account), `secret`, `sameOrigin`, `rateLimit`, `bodyLimit` and `timeoutMs` (`false` for a stream). Each is in `ApiRouteOptions`, above the function.

```quiz unset-secret
Click the line that answers a request to a route whose secret isn't configured on this server.
<!-- code: src/server/http/api-route.ts#define -->
answer: `is not configured`

Without its secret the route doesn't exist: NOT_FOUND, not UNAUTHORIZED. A 401 would tell a scanner that something is there and wants a token.
```

## Checked by tests

- `tests/server/api-route.test.ts`: the helper itself, every check in its order.
- `tests/server/routes.test.ts`: every route with the wrong method, without its secret and with bad input.
- `tests/api/routes-http.test.ts` (G33): every route over HTTP against a real build, its security headers and request id included. A new route needs its row there.
