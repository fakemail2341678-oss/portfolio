# Analytics and errors, by consent

The app can send analytics to PostHog and errors to Sentry, and both are off until configured. Analytics waits for more: the visitor's consent, before which not one line of PostHog's code is downloaded. This lesson reads the browser's side in `src/lib/observability/`: analytics started and stopped by consent, the scrubber that cuts every URL to its path, the Web Vitals sent once analytics runs, and the report a broken page sends when Sentry is off. observability.md has the rest.

## Analytics after consent

<!-- code: src/lib/observability/analytics.ts -->

```quiz consent-race
A visitor accepts analytics, then declines a second later, while posthog-js is still downloading. What does PostHog receive?
- [ ] The events queued before the decline, then nothing
- [ ] Everything: the download had started
- [x] Nothing: when the download finishes, `consented` is false, so PostHog is never started

`stopAnalytics` sets `consented = false` at once. The download's `then` checks it before `posthog.init`, forgets the pending load, and returns null, so nothing is initialised and nothing queued is sent.
```

## No query leaves

<!-- code: src/lib/observability/scrub.ts#posthog -->

The rest of the file does the same for Sentry: an event's request and its Referer, its spans, its breadcrumbs, and the parameters a failed query's message ends with.

## Web Vitals, measured in the field

<!-- code: src/lib/observability/web-vitals.ts -->

## Errors when Sentry is off

<!-- code: src/lib/observability/client-errors.ts -->

```quiz report-flood
Click the line that keeps a component failing on every render from flooding the server's log.
<!-- code: src/lib/observability/client-errors.ts -->
answer: `seen.size >= MAX_REPORTS`

Each message is sent once, and a page sends five at most. The route that takes them limits, cuts and redacts them again, since anyone can post to it.
```
