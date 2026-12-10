# Flows: a user's way through

A flow is what a person does, start to end, in a real browser: sign up, create an item, publish it, delete it. The flows in `e2e/flows/` find things the way a screen reader does (by role and name), act, and check what the page and the server show. This lesson reads Test CRUD's flow and the `test` every spec imports, which fails a test on any console error it didn't expect.

## Test CRUD, start to end

<!-- code: e2e/flows/test-crud.spec.ts -->

```quiz by-role
Why does the flow find the Create button with `getByRole("button", { name: "Create" })` and not a CSS selector?
- [ ] It runs faster
- [x] It finds what a user (and a screen reader) finds: a control's role and its accessible name, which survive a change of markup or class names, and fail when the name is lost
- [ ] Playwright has no CSS selectors

A test by role is also an accessibility check: a button with no name can't be found. `getByLabel` does the same for a field and its label.
```

## The page's guard

`e2e/support/fixtures.ts` exports the suite's `test`. Its guard reads every page the test opens:

<!-- code: e2e/support/fixtures.ts#guard -->

## The suite's `test`

<!-- code: e2e/support/fixtures.ts#test -->

```quiz guard-auto
Click the line that gives every test the guard, whether it asks for it or not.
<!-- code: e2e/support/fixtures.ts#test -->
answer: `{ auto: true },`

An automatic fixture runs for every test of the suite's `test`. A spec that imported `test` from `@playwright/test` would have none of it: always import from `../support/fixtures.ts`.
```

## Writing one

- **Import `test` and `expect` from `e2e/support/fixtures.ts`,** and sign in with `test.use(signedIn("admin"))` (the users are in `e2e/harness/config.ts`).
- **Find by role, label or text,** as a user would. A `data-testid` is for what has no name a user sees (the write mark).
- **Wait for what the user waits for** (`expect(…).toBeVisible()`, `toHaveURL`), never a fixed time. A test that types at once after a load that isn't a `goto` calls `hydrated(page)` first.
- **Make your own data,** with a unique name (`Date.now()`): a retry, another file and another run share the database.
- **An expected console line** (a 404, a 503 the test causes) is allowed with `guard.allow(pattern)`, never by turning the guard off.
- **Signing in through the form** is `auth.spec.ts`'s subject; a test that signs in that way calls `harness.resetRateLimits()` first.
- **Run one:** `pnpm test:e2e e2e/flows/test-crud.spec.ts`, or `pnpm test:e2e --ui` to step through it.
