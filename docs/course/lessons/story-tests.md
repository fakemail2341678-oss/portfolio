# Stories as tests

A story is a component in one state, for people to look at in Storybook. The `stories` project makes each one a test: it renders in a real Chrome, its `play` function runs, and axe fails it on any accessibility violation, twice, in English and light, then in Nepali and dark. This lesson reads the project, how stories run with no server, a story file's head, and two stories that test a form.

## The project

<!-- code: vitest.config.ts#stories -->

## No server, no database

<!-- code: .storybook/aliases.ts -->

Each functions file has its stand-in in `.storybook/mocks/functions/`, with the same exports, answering from sample data:

<!-- code: .storybook/mocks/functions/test-crud.ts -->

```quiz stand-ins
Click the line that makes every story's server function a stand-in.
<!-- code: .storybook/aliases.ts -->
answer: `mocks/functions/$1`

Swapping the whole module, not spying on the real one, keeps the server's code (the database, Better Auth) out of the browser bundle; the stand-ins are spies, so a story can check what was sent.
```

## Two passes

<!-- code: .storybook/variant.ts -->

<!-- code: .storybook/variant-dark-ne.ts -->

```quiz which-pass
A story must wait for a longer Nepali label before it measures. How does it know which pass it runs in?
- [ ] It reads `document.documentElement.lang` before the preview has set it
- [x] It calls `storyVariant()`, which reads the global the second instance's setup file sets before any story renders
- [ ] Each pass builds the stories with a different `define`

Both instances share one Vite server and the same compiled modules, so the difference has to be a value set at run time, not a build constant.
```

## A story file

A story file sits beside its component (`test-crud.stories.tsx` in `src/features/test-crud/components`), and starts by saying what it shows:

<!-- code: src/features/test-crud/components/test-crud.stories.tsx#meta -->

`parameters.app` sets the route, the session and the preferences the app's providers (`.storybook/app-providers.tsx`) render the story inside.

## Stories that test a form

<!-- code: src/features/test-crud/components/test-crud.stories.tsx#form -->

## Writing one

- **Every component gets stories** beside it (`*.stories.tsx`), one per state worth seeing: empty, filled, refused, loading.
- **Set the app with `parameters.app`:** the route (`route`), who is signed in (`session`), the saved preferences (`preferences`).
- **Interactive? Add `play`:** find by role and label, `userEvent` from the play's arguments, `expect` from `storybook/test`. A dialog renders outside the canvas: search `canvasElement.ownerDocument.body`. Wait for what fades in with `waitFor(… toBeVisible())`.
- **Change what a stand-in answers** for one story in `beforeEach` (`mocked(getTestCrud).mockResolvedValue(…)`); Storybook restores the stand-ins before each story renders.
- **Strings from `m.key()`,** so the story passes both passes. Fix what axe finds in either one; there is no allow list.
- **Run it:** `pnpm test:storybook` (both passes, each in a process of its own), or `pnpm test:storybook src/features/<name>` for one folder; `pnpm storybook` to look at them.
