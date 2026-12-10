# Collections and DbScope

An optimistic change needs somewhere to happen: the rows on screen. They are kept in a TanStack DB collection that follows the Query cache (decisions 0294 and 0324). Reads stay Query's, so the server renders the rows Query read; the collection lays the pending changes over them. This lesson reads how a collection fills itself from the cache, the three changes a write makes, and where DB is available at all.

## A collection over the cache

<!-- code: src/lib/crud/collection.ts#collection -->

Test CRUD's `collection.ts` is one line over this: `crudCollection("test-crud", testCrudKeys.lists())`. The collection holds the rows of every cached page of the list, so a row deleted here leaves every page at once, and a refetch writes the server's rows into it.

## The three changes

<!-- code: src/lib/crud/collection.ts#changes -->

These are what an `optimistic` callback calls. They change the collection inside the write's open transaction, so DB can take them back.

## One descriptor per key

<!-- code: src/lib/crud/collection.ts#per -->

The apps' and the products' lists are per user, workspace or project, and their query keys say so. Each key needs its own collection, and each collection must be the same object every time.

```quiz new-object
A feature wrote its descriptor as `const habitRows = (userId) => crudCollection(…)`, without `collectionPer`. What goes wrong?
- [ ] Nothing: the rows are the same either way
- [x] Each call makes a new descriptor, so DB makes a new collection each time, and a write lands in one the list doesn't read
- [ ] The server render fails, because a collection can't take a key

DB keys its collections by the descriptor object. A new object is a new collection: the list reads one, the write changes another, and the change never shows.
```

## From descriptor to rows on screen

<!-- code: src/components/crud/use-crud-collection.ts#collection -->

<!-- code: src/components/crud/use-crud-collection.ts#live-rows -->

`CrudListPage` calls `useLiveRows` for every admin list. The server and the hydrating render show Query's rows; once the collection is ready, the same rows show through it, with whatever changes are pending.

## Where DB is available

<!-- code: src/components/layout/db-scope.tsx -->

The admin's layout mounts it, and so do the apps', each product's and Sikai's. A page outside them can't write optimistically: `useCrudMutation` says so plainly if one tries. A route file never imports a collection module, since route options are in every page's JavaScript; the loader's reads stay in `queries.ts` (decision 0189).
