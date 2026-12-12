# Pacer, Hotkeys, Table, Virtual and AI

Five more TanStack libraries, each behind one or two files of the kit: Pacer paces work, Hotkeys registers shortcuts, Table runs the data table, Virtual windows a long feed, and AI calls the model. A feature never imports most of them: it calls the kit, and the kit is the one place that knows the library. This lesson shows how small a part of each the repository needs.

## Pacer: debounce, throttle, queues

<!-- table: imports:@tanstack/pacer -->

<!-- table: imports:@tanstack/react-pacer -->

Outside React, `AsyncQueuer` is the job queue (`createJobQueue`) and `AsyncRetryer` the write engine's tries ("One write at a time, and the tries"). In React, `useDebouncedValue` is a search while typing and the throttled hooks pace a reload ("Pacing"). Another `setTimeout` needs a `// timer:` comment that says why Pacer doesn't fit.

## Hotkeys: every shortcut

<!-- table: imports:@tanstack/react-hotkeys -->

All of it is in two files: `HotkeysProvider` in the layout's shortcuts provider, and `useShortcuts`, which registers a shortcut with its name and group, so the shortcuts dialog lists every one and `useFormatForDisplay` shows its keys as the platform writes them (⌘ on a Mac).

```quiz hotkeys
A feature needs "N" to open its create dialog. What does it import?
- [ ] `useHotkeys` from `@tanstack/react-hotkeys`
- [x] `useShortcuts` from `src/hooks/use-shortcuts.ts`, with a name and a group
- [ ] Nothing: a `keydown` listener on `window`

The hook registers it where the shortcuts dialog can list it; a raw listener needs a `// keys:` reason and is for a widget's own keyboard model only.
```

## Table and Virtual

<!-- table: imports:@tanstack/react-table -->

One file, `data-table.tsx`, imports Table: `useTable` with only the features it uses (sorting, selection, visibility, pinning), each named, so the rest of the library's features stay out of the bundle. Sorting and pages are the server's ("The table"): the table runs in manual mode.

<!-- table: imports:@tanstack/react-virtual -->

`useWindowVirtualizer` renders only the rows of a feed near the screen, however long it grows ("The cursor contract").

<!-- The AI client is shared by the portfolio, Taskline and Kharcha (strip-demo's SHARED): a stripped checkout without any of them has no @tanstack/ai, so the section goes with each. -->
<!-- portfolio:start -->
<!-- taskline:start -->
<!-- kharcha:start -->
## AI: one model, on the server

<!-- table: imports:@tanstack/ai -->

<!-- table: imports:@tanstack/ai-gemini -->

The model is made once in `src/server/ai/client.ts`: Gemini through its adapter, its requests through `createOutbound`. A service takes it as `ai` among its services, and a test passes `fakeText()` from `@tanstack/ai/testing` instead, so no test calls Gemini. Without a key the UI hides every AI control.

```quiz ai-test
How does a server test run a service that asks the model?
- [ ] It calls Gemini with a test key
- [ ] It mocks `@tanstack/ai-gemini` with `vi.mock`
- [x] It hands the service `fakeText()` as its `ai`, which answers with the text the test gives

The model is a service like the database: what the test hands in is what the service uses.
```
<!-- kharcha:end -->
<!-- taskline:end -->
<!-- portfolio:end -->
