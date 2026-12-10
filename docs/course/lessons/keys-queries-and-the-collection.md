# Keys, queries and the collection

Three small files connect the server functions to the components. `keys.ts` names every piece of cached data, `queries.ts` says how to read and write each one, and `collection.ts` holds the list's rows where an optimistic write can change them at once.

## The keys

TanStack Query caches each read under a key, an array. Keys are built in one place, so a read and the invalidation after a write always agree, and every key starts with the feature's name: invalidating `testCrudKeys.all` refreshes everything Test CRUD has cached.

<!-- code: src/features/test-crud/keys.ts -->

## The queries

A query's options are its key and the function that fetches it. The loader and the component use the same options, so the component finds what the loader put in the cache.

<!-- code: src/features/test-crud/queries.ts -->

This file imports the server functions, and with them their client stubs. That is why route files never import it at the top: their loaders `await import()` it, so it loads with the page that needs it, not with every page.

## The collection

<!-- code: src/features/test-crud/collection.ts -->

The list's rows live in a TanStack DB collection as well as in the Query cache. An optimistic write changes the collection (`insertRows`, `updateRows`, `deleteRows`), and every list on screen shows the change at once, before the server answers. The collection reads its rows from the list queries, so the two never drift.
