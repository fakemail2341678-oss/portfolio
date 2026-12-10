# The test tools

The test suites have packages of their own: Vitest runs the projects of "Tests in Vitest", Testing Library renders components and acts as a user, Storybook's stories are tests too, fast-check generates inputs, and Playwright drives a browser. Their tables show how little of each library a test needs, and where a suite puts a file of its own between its tests and the library (Playwright's fixtures, Vitest's setup files). This lesson reads the tables against what "Tests in Vitest" and "Tests in the browser and beyond" showed.

## Vitest

<!-- table: imports:vitest -->

`describe`, `it` and `expect` are in almost every test, `vi` wherever a module is replaced. `inject` is how a test reads what the setup file `provide`d: the api suite's cookies and the ids of the server functions the build holds.

## Components and stories

<!-- table: imports:@testing-library/react -->

<!-- table: imports:storybook -->

A component test renders with `render` and asks the page as a user sees it: `screen.getByRole`, by role and name, never by class ("Components in jsdom"). A story's `play` function does the same through `storybook/test`, and every story is also run by Vitest in a real browser, with axe ("Stories as tests").

## Inputs a person wouldn't think of

<!-- table: imports:fast-check -->

A property test states what holds for every input, and fast-check tries hundreds, then shrinks a failure to its smallest case: order keys, the list's URL, every server function fed values its schema refuses ("Fuzzing every server function").

## Playwright

<!-- table: imports:@playwright/test -->

```quiz fixture
The flows run hundreds of tests, yet Playwright's `test` and `expect` are imported in a couple of files. Where do the flows get them?
- [ ] From the global scope, as Jest offers them
- [x] From `e2e/support/fixtures.ts`, which extends Playwright's `test` with the suite's console guard and fixtures
- [ ] From Vitest

Each flow imports the suite's own `test`, so a console error fails any test without a line in it ("The harness the browser meets").
```

## Vite

<!-- table: imports:vite -->

Vite is mostly a command (`pnpm dev`, `pnpm build`); the code imports it for the config and for two scripts that build with it. `@vitejs/plugin-react` and the Babel plugin are the previous lessons' "React and its compiler".
