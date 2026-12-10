# Email, push, errors and analytics

The packages that talk to other services: email (templates as React, sent through Resend), web push, errors and traces (Sentry), product analytics (PostHog) and the page's vitals. Each sits behind one module of `src/server` or `src/lib/observability`, and each reaches the network through the app's own call out where it can, so a deadline, a host list and a log line apply to it as to any other call. This lesson shows each one's part, and a few small packages that do one job.

## Email

<!-- table: imports:react-email -->

<!-- table: imports:resend -->

A template is a React component built from React Email's parts (`Html`, `Preview`, `Section`…), with one layout every email shares. `render` turns it into HTML and `toPlainText` into the text part. Resend only sends: its client is wrapped in the app's `outboundCall`, and a test hands in its own client in its place.

## Web push

<!-- table: imports:web-push -->

`web-push` is asked only for the signed request (`generateRequestDetails`: the encrypted payload and the VAPID headers); the app sends it with `createOutbound`, like any call out ("A call out to another service").

```quiz push-send
Why does the app build the push request with `web-push` but send it itself?
- [ ] `web-push` can't send from a server
- [x] Sent through `createOutbound`, the request gets the app's deadline, host list and log line, and a test can fake the network as for any other call
- [ ] To send to several browsers at once

The package's own sender would be a second way to call out, with none of that.
```

## Errors and analytics

<!-- table: imports:@sentry/tanstackstart-react -->

<!-- table: imports:posthog-js -->

<!-- table: imports:posthog-node -->

<!-- table: imports:web-vitals -->

Sentry wraps the server's `fetch` handler and the request middleware, and its Vite plugin uploads source maps only when the build has its three variables; without a DSN all of it does nothing. PostHog in the browser is imported only after consent, with `import()`, so before that the page holds none of its code and sets no cookie ("Analytics and errors, by consent"). On the server, `posthog-node` sends events and reads feature flags.

```quiz consent
How does the scan show that PostHog's browser code waits for consent?
- [x] `posthog-js` is taken as `* as …`, the whole module: `import()` loads it when the visitor agrees
- [ ] It shows a type only
- [ ] It shows nothing: PostHog isn't imported

A static import would put it in the page's bundle; the dynamic one makes it a chunk of its own, downloaded on consent.
```

## Hosts

<!-- table: imports:@vercel/functions -->

`waitUntil` keeps a Vercel function alive for the work after the response, and `attachDatabasePool` for the pool's idle connections; elsewhere both do nothing. The app's own `waitUntil` (`src/server/http/shutdown.ts`) calls Vercel's and also keeps the work until it settles, so on Coolify a `docker stop` waits for it.

## Small and sharp

<!-- table: imports:uuid -->

<!-- table: imports:fractional-indexing -->

<!-- table: imports:sanitize-html -->

- **`uuid`'s `v7`** is `newId()`: an id made in the browser, ordered by time, so an optimistic create can send its own id and a retry finds the row already there.
- **`fractional-indexing`** gives an order key between two others, so a row moved in a list changes only its own key.
- **`sanitize-html`** cleans rich text on the server, against an allow-list of tags and attributes.
