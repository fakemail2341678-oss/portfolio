# Shared libraries: analytics and errors, and who is signed in

Notes for the module "Shared libraries and hooks": the browser's analytics and error reports (`src/lib/observability/`), then the session, guests, the auth client and the hooks around them. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/lib/observability/analytics.ts
<!-- lines: all -->

### `import type { PostHog } from "posthog-js";`

PostHog's type only: importing the type downloads nothing. The public environment.

### `Browser analytics (PostHog), strictly opt-in.`

The three promises this file keeps.

### `- No VITE_POSTHOG_KEY:`

Not configured: every function does nothing.

### `- posthog-js is downloaded and initialised only after`

Before consent there is no PostHog code on the page, no cookie, no request.

### `- Revoking consent opts out`

After it, nothing more is sent and nothing PostHog stored stays.

### `export const analyticsKey =`

The project key, or undefined.

### `Where PostHog's events go.`

The configured host, or PostHog's US cloud.

### `Where posthog-js fetches its remote config`

PostHog's cloud serves its config from an assets host per region; a proxy of your own serves both from one host.

### `export const analyticsAssetsHostOf =`

`https://eu.i.posthog.com` gives `https://eu-assets.i.posthog.com`; any other host stays as it is.

### `PostHog's own cookie/localStorage name`

The name PostHog stores its identity under; the server reads the distinct id from the cookie.

### `let client: PostHog | null = null;`

The started client, once there is one.

### `let loading:`

The download and start under way, so two callers share one.

### `Whether the visitor's consent stands`

Consent can be withdrawn while the library downloads: this says whether it still stands when it arrives.

### `Resolves when the page is shown:`

A page the browser prerendered (a link it guessed you would open) is not seen yet: it waits until the visitor opens it, and one never opened sends nothing.

### `const whenShown =`

`document.prerendering`, with its event; any other page, at once.

### `Loads and initialises PostHog (once)`

Called by `ObservabilitySync` (`src/components/layout/observability.tsx`) whenever the saved consent is "granted": right after "Accept", and on every visit after.

### `if (!analyticsKey || typeof window`

Not configured, or on the server: nothing.

### `consented = true;`

Consent stands. Started already: capture again.

### `client.opt_in_capturing(`

Without the `$opt_in` event: accepting is not an event worth counting.

### `const key = analyticsKey;`

The key, narrowed to a string for the callback.

### `loading ??= whenShown()`

One load, however many callers: once the page is shown,

### `// The scrubber loads with posthog-js`

the library and the scrubber, in parallel: no page needs the scrubber before consent.

### `.then(([{ default: posthog }, { scrubPostHogEvent }]) => {`

Both arrived.

### `// Declined after accepting`

Consent withdrawn while they downloaded: nothing starts, and the next "Accept" loads again.

### `posthog.init(key, {`

PostHog started, sending to the host.

### `// Pageviews are sent on router navigation`

A single-page app's pageviews come from the router, not from PostHog watching the URL. Page leaves still count.

### `// Only named events`

No click capture, no session recording, no surveys, and no profile for anonymous visitors.

### `persistence: "localStorage+cookie",`

The identity in local storage and a cookie, so the server can read it.

### `// Every URL without its query`

Every event passes the scrubber before it leaves.

### `client = posthog;`

The client, for everything after.

### `return loading;`

The shared promise.

### `Consent withdrawn: stop sending`

Called by the same component whenever the saved consent is anything else: declined, withdrawn, or never given.

### /^\s*consented = false;$/

Consent no longer stands. A started client stops sending,

### `client.opt_out_capturing();`

and forgets the identity.

### `if (analyticsKey && typeof document`

Then what PostHog stored, under its name:

### `try {`

its local storage entry, which privacy modes may not allow;

### `// biome-ignore lint/suspicious/noDocumentCookie: removing PostHog's`

and its cookie, expired at once.

### `type TrackOptions = {`

How an event is sent.

### `Skip PostHog's batch queue`

At once rather than in a batch; on a page being hidden, by `sendBeacon`, which survives the page closing.

### `Sends an event if analytics is running`

The one function the app's code calls: an event's name and its properties.

### `const options = sendInstantly`

PostHog's own option, only when asked.

### `if (client) client.capture(`

Running: sent.

### `// Consented but still downloading`

Consented and loading: sent once it is ready. No consent: nothing.

### `Ties the analytics events to a signed-in user`

After sign-in, the user's id; nothing when analytics isn't running.

### `After logout: a fresh anonymous id`

So the next person in this browser isn't counted as the last.

### `Whether analytics is loaded and capturing.`

Started, and not opted out.

## src/lib/observability/scrub.ts#posthog
<!-- lines: all -->

### `A URL, or a path, without its query and fragment.`

A page's URL can hold a secret: a reset link's token, an address, a search. The path is what reports need.

### `const cut = url.search(`

Everything from the first `?` or `#` goes.

### `An error's text without a failed query's parameters`

Drizzle ends a failed query's message with its parameters, which are the row: a token, an address. The query and the stack stay.

### `export const withoutQueryParams =`

From `params: ` to the stack's next frame, or the end: `[redacted]`.

### `The PostHog properties that hold a page's URL`

The page and the one before it, first seen and now.

### `A PostHog event's property bags:`

The event's own properties, and the ones it sets on the person.

### `the event with every URL property cut to its path`

PostHog's `before_send`, given each event before it is sent.

### `if (!event) return event;`

An event already dropped stays dropped.

### `for (const bag of`

Each bag there is,

### `for (const name of POSTHOG_URL_PROPERTIES) {`

each URL property in it, cut to its path, in place.

### /^\s*return event;$/

The event, to be sent.

## src/lib/observability/web-vitals.ts
<!-- lines: all -->

### `import type { Metric } from "web-vitals";`

The library's type, and `track`.

### `PostHog event carrying one Web Vitals measurement`

The event's name.

### `The properties sent with each measurement.`

Rounded, and the path without its query or hash: a search can hold personal data.

### `export const webVitalProperties = (`

The measurement's name, value, rating and navigation type, and the path.

### `metric: metric.name,`

CLS, LCP or INP.

### `value: metric.name === "CLS"`

CLS is a small score, kept to four decimals; the others are milliseconds, whole.

### `rating: metric.rating,`

Good, needs improvement or poor; how the page was reached; where.

### `let started = false;`

Started once per page.

### `Real-user CLS, LCP and INP, sent to PostHog.`

Started once analytics runs, so it follows consent. The library reads entries the browser buffered, so starting late still measures the load.

### `CLS and INP are final when the page is hidden`

Their reports go by `sendBeacon`, and cover the document's whole life, client-side navigations too; `path` is where the visitor was when the value was reported.

### `export function startWebVitals() {`

Start measuring.

### `if (started || typeof window`

Once, and only in the browser.

### `void import("web-vitals")`

The library downloads only now.

### `const send = (metric: Metric) =>`

Each report becomes a `web_vital` event, sent at once.

### `onCLS(send);`

The three measurements.

## src/lib/observability/client-errors.ts
<!-- lines: all -->

### `import { isAppError } from "@/lib/errors";`

To tell an expected refusal from a crash.

### `The browser's errors, sent to the server log when Sentry is off`

An uncaught error, a rejected promise no one handled, or what an error boundary caught: without this, a page that breaks in a visitor's browser leaves no trace.

### `Loaded on the first error`

A working page never downloads it. The route that takes the reports limits, cuts and redacts them; the page sends each error once, five at most.

### `Where the reports go;`

The route's path.

### `What sent the error:`

The window's `error` event, its `unhandledrejection` event, or a boundary.

### `const MAX_REPORTS = 5;`

At most five a page, and the errors already sent.

### `Sends one error to the server log:`

The error and what sent it.

### `if (isAppError(error) && error.status < 500) return;`

A refusal (not found, forbidden) was the server's answer, and the server logged it.

### `const known = error instanceof Error`

A thrown string, or anything else, made an `Error`.

### `${known.name}:${known.message}`

What makes two errors the same.

### `if (seen.has(key)`

Sent already, or five sent: nothing. Otherwise it counts as sent.

### `const requestId = isAppError(error)`

A server error's request id, to find its log line.

### `void fetch(CLIENT_ERRORS_PATH, {`

Posted as JSON.

### `// Sent even while the page is closing.`

`keepalive` lets the request outlive the page.

### `body: JSON.stringify({`

What sent it,

### `name: known.name.slice(0, 80),`

the name, the message and the stack, each cut to a length,

### `url: window.location.href.slice(0, 2000),`

the page, and the request id when there is one. The route takes the query off the URL.

### `}).catch(() => {`

A report that fails is dropped: offline, or the server is what broke.

## src/lib/session.ts
<!-- lines: all -->

### `import type { QueryClient }`

The query client's type, and the permissions' type.

### `// biome-ignore lint/style/noRestrictedImports`

Shared code imports no feature; a type is erased at build, which the standard allows and the lint rule can't tell.

### `Better Auth's admin flag`

The two roles Better Auth's admin plugin knows; what a role may do is the permissions'.

### `The signed-in user as the app reads them`

The fields the app reads.

### `Session shape shared by the router context`

What the root's `beforeLoad` puts in the context and the middleware reads. The permissions are resolved on the server for every request, since a role can change at any time; the browser only shows or hides with them.

### `user: SessionUser;`

The user and their permissions.

### `Set when AUTH_REQUIRE_ADMIN_2FA is on`

An admin without two-factor, when it is required: no permissions until they turn it on.

### `Set on a session an admin opened as this user`

Impersonation: the admin's id, so the page shows a banner with the way back.

### `Set on a guest session`

A visitor trying the apps without an account: no permissions, no account pages, and their data kept if they sign up.

### `A signed-in caller as a product's services see them`

The id, whether a guest, the permissions: what a product's guard passes on. Which rows they may touch is the product's question.

### `The caller of a session, for a product's`

Made from a session.

### `The first part of every auth query's key`

Every auth read's key starts with it, so one call can drop them all.

### `The session's query key.`

Where the root puts the session on every request, and where `useSession` reads it: shared code needs no feature to know who is signed in.

### `How long a read session stays fresh`

A minute; each navigation reads it again anyway.

### `Drop cached auth state after sign-in`

After signing in or out, or changing the account: what is on screen reads again now, the rest when next read. Not every query: a read the server rendered and nothing reads has no `queryFn` in the browser, and refetching it threw.

### `Forget every cached read no component on screen uses`

When who is signed in changes. Loaders read with `staleTime: "static"`, and many keys don't name the user, so the last user's rows would be served to the next one from memory.

### `So is a read still on its way`

Kept: what is on screen (so the page doesn't suspend while it changes) and a read still running, which is the new page's: removing it cancelled the page's read and showed an error.

### `export const forgetUnusedReads =`

No observer, and not fetching: removed.

### `contains every one of`

Every permission required is granted.

### `True when the permissions open the admin area`

Any permission opens it: a session holds only the catalogue's.

### `Where signing in lands when no`

The admin, for someone who may enter it or must turn on two-factor first; the apps for everyone else.

## src/lib/session-scope.ts
<!-- lines: all -->

### `Sections that never read the session`

A section that shows nothing per user skips the lookup: the root puts `session: null` in the context, and `useSession` doesn't fetch it after hydration. A server function still checks the session itself.

### `export type SessionScope = "skip";`

The one value.

### `declare module "@tanstack/react-router" {`

Added to the router's `staticData` type, so a route can say it and a typo fails the type check.

### `"skip": this section never reads the session`

The option.

### `True when a matched route skips the session.`

Any matched route saying "skip" is enough: a layout says it for its children.

## src/lib/guests.ts
<!-- lines: all -->

### `Guest sessions (decision 0185):`

A guest and everything they made are deleted a week after they started, unless they sign up or in first.

### `a section that starts guests of its own`

A cookie a section sets just before it starts a guest: the guest gets only that section's samples.

### `Read by the server only as a section id`

Lowercase letters, at most 20: anything else is no scope.

### `Sets the scope for the guest about to start`

A minute is enough for one sign-in. `@public`: a project without the product sections still keeps it.

### `// biome-ignore lint/suspicious/noDocumentCookie: one short-lived`

`document.cookie`, since the Cookie Store API isn't in every browser.

## src/lib/auth-client.ts
<!-- lines: all -->

### `import { passkeyClient }`

Better Auth's React client and the plugins the app uses, the locale and its header.

### `Browser client for Better Auth`

Every request carries the page's locale, so a verification, a code or a reset email arrives in the user's language.

### `export const authClient`

One client for the browser.

### `onRequest: (context) => {`

Each request gets the locale header.

### `// twoFactorClient without a redirect`

The plugins: admin, email codes, two-factor (the login form shows the code step itself), guests and passkeys.

## src/hooks/use-can.ts
<!-- lines: all -->

### `import type { ReactNode } from "react";`

React's node type, the permissions' type (a type only, hence the comment), the access helpers, `hasAll` and `useSession`.

### `Permissions in the UI.`

What to show, never what is allowed: every server function checks its own permission.

### `The signed-in user's permissions`

From the session the server read for this request; none when signed out.

### `True when the user holds every one of`

`useCan("test-crud:update")`.

### `True when the user holds at least one of`

Any of them; none named, false.

### `What the user may do to a record they create now`

A row created optimistically needs `canEdit` and `canDelete` before the server's answer: the scopes say which permissions allow each, all rows or one's own.

### `only for users holding every one of`

A component around what only some may see.

### `permission: Permission | Permission[];`

One permission or several, what to show, and what to show otherwise.

### `const can = useCan(`

The children, or the fallback.

## src/hooks/use-sign-out.ts
<!-- lines: all -->

### `import { useQueryClient }`

The query client, the router, the session helpers and the localized href.

### `Signs out, refreshes the cached auth state`

Every shell's menu and the command palette sign out through this.

### `export function useSignOut(`

Where to land, home by default.

### `return async () => {`

The function a menu item calls.

### `// Loaded on demand:`

The auth client is about 11 kB, and every page's header uses this hook: it downloads when someone signs out.

### `await authClient.signOut();`

The server ends the session.

### `await refreshAuth(queryClient);`

The auth reads drop.

### `await router.navigate(`

Then to the landing page, in the current language, replacing this page in the history.

### `// The previous page's reads were the user's`

Then the rest of the reads: none stays for the next person.
