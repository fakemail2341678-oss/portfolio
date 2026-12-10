# A call out to another service

The server calls other services: Cloudinary for images, Cloudflare for a captcha, an AI model, and each product's own (a film catalogue, a chess site). A call out is the slowest and least reliable thing a request does, and the one a user's input could aim at the wrong machine. So every call goes through `createOutbound` (decision 0300), a rule of the server code (`.claude/rules/server.md`): no bare `fetch` to another host.

## A call, as a service makes it

Checking a captcha token is one `POST` to Cloudflare:

<!-- code: src/server/http/turnstile.ts#verify -->

The client is made once per service, with its base URL and its limits, and then used as `fetch` is. A test passes its own `fetcher` and never reaches Cloudflare.

## What every call gets

<!-- code: src/server/http/outbound.ts#create -->

```quiz blocked-host
Click the line that stops a call from leaving for a host that isn't the service's.
<!-- code: src/server/http/outbound.ts#create -->
answer: `if (!origins.has(url.origin))`

The check compares the URL's origin with the service's own, before anything is sent, so whatever a user's input adds to a path or a query can't point the server at another machine (server-side request forgery). A redirect is an error too, so the service itself can't send the call elsewhere.
```

## What a failure becomes

A call that fails throws `UpstreamError`, which the error mapper turns into UPSTREAM_UNAVAILABLE (503); a blocked host is the code's own bug, INTERNAL. An answer with an error status is returned as it is: what a 404 from the catalogue means is the client's to say.

An SDK that makes its own requests (Resend's, for email) can't take this `fetch`; it is wrapped in `outboundCall` instead, which gives it the same timeout, log line and error.

## Checked by tests

`tests/unit/outbound.test.ts` covers the hosts, the timeout across retries, the backoff and `Retry-After`, the size cap and the log line. The network gate (`pnpm test:network`, G41) makes the real services fail, time out or cut off in the e2e harness and checks each page's error state.
