# Query, DB, Form and Store

Four TanStack libraries hold the page's state: Query the server's data, DB the rows a list writes optimistically, Form a form's values, Store the preferences. "Data and state" and "The UI kit" read the code built on them; this lesson shows what each gives the code, so you can see which parts of a library the repository uses and which it leaves alone.

## Query: the server's data

<!-- table: imports:@tanstack/react-query -->

`useSuspenseQuery` with `queryOptions` is the one way to read first-paint data: the loader awaits `ensureQuery(queryClient, opts)` and the component reads the same options. `useQuery` is for what the first paint doesn't need, always with `enabled` or a comment saying why not. `mutationOptions` describes a write the write hook runs. `focusManager` is given a paced listener, so a tab that comes back refreshes what is stale once, not once per event ("Reads: the cache and its defaults"), and the client entry asks `onlineManager` before reporting an error: offline, a failed request is the offline page, not a bug.

```quiz use-query
A component needs the list of countries only when its dialog opens. Which is right?
- [ ] `useSuspenseQuery`, so the page waits for it
- [x] `useQuery` with `enabled: open`
- [ ] A `useEffect` that fetches when `open` turns true

The first paint doesn't need it, so the page shouldn't wait; an effect that fetches is what NEVER 1 forbids.
```

## DB: rows that change before the server answers

<!-- table: imports:@tanstack/react-db -->

A collection holds a list's rows in the browser; `useCrudMutation` writes into it at once and sends the write to the server, rolling it back on a refusal. `DbProvider` is mounted by `<DbScope>` only on the pages that use it, so DB's runtime stays out of every other page.

## Form: a form's values

<!-- table: imports:@tanstack/react-form -->

`createFormHook` builds `useAppForm` once with the kit's fields ("The form kit"), and `formOptions` is how a feature declares a form's defaults and validators beside its schema. Nothing else of the library is imported: a form is always the kit's.

## Store: the preferences

<!-- table: imports:@tanstack/react-store -->

One store per request holds the theme, the density and the tables' columns, seeded from cookies so the first byte renders them ("Preferences in the Store").

```quiz store-why
Why are the preferences in a Store rather than in Query?
- [x] They are the browser's own state, read on every render and written by the user, not data fetched from the server
- [ ] Query can't hold a value without a server function
- [ ] The Store is faster than Query

Query caches what the server answers and decides when it is stale; a theme never goes stale.
```
