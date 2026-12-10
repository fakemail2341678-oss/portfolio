# Components in jsdom

The `components` project renders React in jsdom, a page in memory with no layout and no paint, and drives it as a user would: by role and label, typing and clicking. This lesson reads the project, the setup that gives jsdom what the kit expects of a browser, and a test of the write hook's optimistic form, from the click to the server's refusal.

## The project

<!-- code: vitest.config.ts#components -->

## What jsdom lacks

<!-- code: tests/setup/dom.ts -->

```quiz dom-guard
Every project of `pnpm test` lists `tests/setup/dom.ts`. Why does the server project not pay for Testing Library?
- [ ] The server project skips setup files
- [x] The file loads Testing Library only when `window` exists, and only a jsdom file has one: in Node the `if` is false and nothing is imported
- [ ] Vitest strips imports a test never calls

A server file that starts with `// @vitest-environment jsdom` gets a DOM, and with it the matchers and the stubs: the guard follows the file, not the folder.
```

## A test of the optimistic form

The test builds the smallest app the hook needs: a query client, TanStack DB, a router with two pages and a form on one of them. The server is a function the test holds until it chooses to answer.

<!-- code: tests/components/crud/use-crud-form.test.tsx -->

```quiz nothing-left
Click the line that checks the row shown at once is gone after the server refused.
<!-- code: tests/components/crud/use-crud-form.test.tsx -->
answer: `expect(collection.size).toBe(0);`

The optimistic insert put the row in the collection before the server answered; a refusal rolls it back. Without this line a refused create could leave a row only this browser sees.
```

## Writing one

- **Where:** `tests/components/<folder>/<subject>.test.tsx`, beside the kit's folder it tests (`crud`, `forms`, `filters`).
- **Render what the component needs, no more:** a `QueryClient`, a `DbProvider` over `createDbClient` for a collection, `createMemoryHistory` and a route tree of your own for a router (`tests/utils/render-in-router.tsx` does it for one page).
- **Find things as a user does:** `getByRole` with a name, `getByLabelText`; `findBy…` waits for what appears later. A test id only where nothing else names it.
- **Act as a user does:** `userEvent.setup()`, then `type` and `click`. Radix menus open on pointer events, so `element.click()` doesn't open them.
- **Hold the server** with a promise you resolve (`gate()` above) to see the screen between the click and the answer; wrap the answer in `act` so React settles.
- **A string the app writes with `m.key()`** is asserted with `m.key()` too, so the test holds in both languages. The test above builds its own form, so its labels are its own.
- **What a screen reader hears** is a test here too: a `*-screen-reader.test.tsx` listens with a virtual screen reader (`tests/utils/screen-reader.ts`), in both languages.
