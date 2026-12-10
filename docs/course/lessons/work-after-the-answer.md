# Work after the answer

Some work belongs to a request but shouldn't hold up its answer, or can't run inside its transaction: an email about the change just saved, a counter, a message to an open page. And some work is too long or too fragile for a request at all. This lesson reads how the first is handed off, and the shape the second takes.

## After the commit

A notification is a row, written in the change's transaction; its email goes only once the transaction has committed, since `inTransaction` may run the work again and an email can't be taken back (decision 0286):

<!-- code: src/server/notify/deliver-after.ts -->

The service collects the instant notifications' ids inside the transaction and calls `deliverAfter(services.deliver, ids)` once it has returned. `services.deliver` sends them in the background, after the response.

## In the background, and not lost

<!-- code: src/server/http/shutdown.ts#wait-until -->

```quiz why-track
Why does `waitUntil` keep each promise in a set until it settles?
- [ ] To send them all at once at the end of the request
- [x] So a graceful stop waits for them: on `docker stop`, `shutdown()` gives them up to three seconds before ending the database pool
- [ ] To retry the ones that fail

On Vercel, the platform's `waitUntil` keeps the function alive; on the Node server nothing would, and an email half sent when the pool closed would be lost ("The image: migrate, serve, stop").
```

## A job too long for a request

Bulk email, an import, work that calls a slow service: that goes to a job service, and the request only enqueues it (recipes.md, "Background jobs"). Workflow DevKit, Inngest and Trigger.dev all run a job as named steps: a step that fails is retried, and one that succeeded never runs again. `/dev/examples/background-jobs` shows that shape in the request:

<!-- code: src/server/examples/jobs.ts#steps -->

```quiz step-idempotent
The step "send-email-batch" sends the emails, then fails to record that it did, and is retried. What must the step do to be safe?
- [ ] Nothing: a step that failed didn't happen
- [x] Be idempotent: check by the batch's id what was already sent, so a retry sends nothing twice
- [ ] Catch every error so it never retries

A retried step may have done part of its work. Each step does one thing, reads its input by id, and can run twice with the same result, as an optimistic create can be sent twice ("One write at a time, and the tries").
```

This runner is in memory and dies with its request: it shows the shape, never real work. The scheduled jobs (`defineCron`) use the same idea, named steps, each failing on its own ("A scheduled job").

## Caching a page instead of rendering it

The cheapest work is none: a page that is the same for everyone can be served from the CDN without running the server at all. Its route sets `headers: () => ({ "cache-control": publicCache({ sMaxAge: 300, staleWhileRevalidate: 86_400 }) })`: `max-age=0` for the browser, `s-maxage` and `stale-while-revalidate` for the CDN (`publicCache`, read in "Headers and safe redirects").

Never on a page that reads the session, a preference cookie or anything else of the request: the root layout renders the header from the session, so a page qualifies only under a layout that doesn't, and its HTML must be the same signed in and out. The nonce is per response, so a cached page shares one until it expires, which still works and is one more reason to cache only public pages (recipes.md, "Caching public pages").
