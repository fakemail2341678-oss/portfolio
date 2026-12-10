# Preferences in the Store

The theme, the presets, the sidebar and each table's page size and columns are the user's preferences: not server data, not shareable in a link, but they must survive a reload and render right on the first byte. They live in one TanStack Store, saved in cookies the server reads on every request (decision 0065). This lesson reads how the cookies become preferences, how a change is saved, and how a component reads one.

## Cookies in

<!-- code: src/lib/stores/preferences.ts#parse -->

The router calls this through `readPreferences()` when it is made (`src/router.tsx`): with the request's cookies on the server, with `document.cookie` in the browser. Both renders start from the same values, so the server's HTML has the user's dark theme and the browser's first render agrees: no flash, no hydration mismatch.

## Saved as a cookie

<!-- code: src/lib/stores/preferences.ts#cookie -->

A cookie, not `localStorage`, because the server can't read `localStorage`: a theme kept there would render light on the server and switch after the page loaded.

## The store and its actions

<!-- code: src/lib/stores/preferences.ts#store -->

```quiz both-places
The user turns on the dark theme and reloads the page. Why is the server's HTML already dark?
- [ ] The browser sends the store's state with each request
- [x] `setTheme` wrote the `theme` cookie, and the server parses the request's cookies into the router's store before it renders
- [ ] The root route reads the theme from `localStorage` before the page shows

Each action changes the state and writes its cookie together. On the next request the router makes the store from `parsePreferences(cookies)`, so the server renders with the theme the user picked.
```

## Reading one

<!-- code: src/lib/stores/use-stores.ts#hooks -->

`useTheme`, `useSidebar`, `useTablePreferences(tableId)` and `useAppearance` are built the same way. Server data never goes into a store: Query and DB own it (state.md).
