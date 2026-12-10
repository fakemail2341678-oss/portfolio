# When a page fails

A page that can't be shown still owes the user three things: what happened, in their language; a way forward that can work (sign in, go back, try again, go home); and a reference support can find in the logs. `src/components/errors/` gives every failure one page with a variant per kind, picks the variant from the error, and draws it in whatever frame it lands in. The router uses three of its components as its defaults (`src/router.tsx`): `ErrorPage`, `NotFoundPage` and `PendingPage`.

## One page, a variant per failure

<!-- code: src/components/errors/status-page.tsx -->

```quiz forbidden-next
A signed-in user opens a page their role may not see. What does the status page offer, beside the home link?
- [ ] "Sign in", to sign in as someone else
- [x] "Go back"
- [ ] "Try again"

Signing in again won't change their role, and trying again will fail the same way: "forbidden" goes back. "Sign in" is for "unauthorized", where it can help.
```

`public/404.html` and `public/500.html` say the same in both languages, for when the app itself can't answer.

## From an error to a variant

<!-- code: src/components/errors/error-page.tsx -->

The lessons "One envelope for every error" and "Where every error becomes the envelope" followed an `AppError` from the server to the browser; this is where it ends.

```quiz offline-variant
Click the line that turns a failed request into "offline" instead of a crash.
<!-- code: src/components/errors/error-page.tsx -->
answer: `if (!isAppError(error)) return online ?`

An error that isn't an `AppError` never got an answer from the server. If the browser is offline, the request never left, and "Try again" is the honest way forward.
```

## Not found, and a section's own home

<!-- code: src/components/errors/not-found-page.tsx -->

<!-- code: src/components/errors/section-home.tsx -->

A product's layout wraps its frame in `SectionHome` with a link to its own start page and its display face; `useSectionHome()` (in `use-section-home.ts`) is how the status page reads it.

## While a page loads

<!-- code: src/components/errors/pending-page.tsx -->

The router shows it after a second (`defaultPendingMs`), and then for at least half a second (`defaultPendingMinMs`), so a load that ends just after the second doesn't flash it.
