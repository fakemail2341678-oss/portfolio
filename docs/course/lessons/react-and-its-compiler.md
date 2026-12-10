# React and its compiler

React 19 renders every page, on the server and then in the browser, and the React Compiler memoizes it at build time. Most of what the code takes from React is a handful of hooks and types; what it leaves out says as much: no `useMemo` or `useCallback` for speed, because the compiler does that work. This lesson reads the plugins that build it and what the code imports.

## What the code takes from React

<!-- table: imports:react -->

- **`useState`, `useRef` and `useEffect`** are most of it. An effect never fetches the first paint's data (the loader does); it subscribes, focuses, or syncs with the browser.
- **`useId`** names the pairs a form and its labels need (`aria-describedby`, `htmlFor`): ids that match between the server's HTML and the browser's.
- **`Suspense` and `lazy`** wait for a page's data and load what the first paint doesn't need (the charts, the rich text editor) when it is shown.
- **`useSyncExternalStore`** reads a value from outside React, such as a media query or a store, the same on the server and in the browser.
- **`useMemo` is rare on purpose:** each one left holds an identity something depends on (a TanStack DB collection), with a comment saying so.

<!-- table: imports:react-dom -->

`hydrateRoot` is the client's entry (`src/client.tsx`), and `react-dom/server` is the tests' way to render on the server and look at the HTML.

## The compiler

<!-- code: vite.config.ts#react -->

```quiz exclude
Click the line that keeps the compiler away from the message functions Paraglide generates.
<!-- code: vite.config.ts#react -->
answer: `exclude: [`

`include` takes all of `src`, and the messages are under `src/paraglide`: the exclusion is what saves Babel a thousand modules on every start.
```

```quiz memo
A component computes a filtered list on every render. What does the standard want?
- [x] Nothing: write the computation plainly; the compiler memoizes it
- [ ] Wrap it in `useMemo`
- [ ] Move it into a `useEffect` that sets state

NEVER 7: `useMemo` and `useCallback` for speed are the compiler's job. An effect that sets state renders twice for nothing.
```
