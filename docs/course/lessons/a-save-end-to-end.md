# A save, from the form to the row

You fill in the new item form at `/admin/test-crud/new` and press Create. The row shows in the list at once, before the server has answered. This lesson follows that save to the database and back, and shows what happens when the server says no.

## The whole path

Here is the save at a glance, one step per file, on three lanes: the browser, the server, and the database. The row is on screen at step 3, long before the database has it.

```flow save
A save, from the Create button to the row and back.
lanes: Browser | Server | Database
Browser | src/features/test-crud/components/test-crud-form.tsx | The form gives `useCrudForm` its mutations and spreads what the hook returns.
Browser | src/components/crud/use-crud-form.tsx | The hook validates the values with the form's schema and makes the item's id in the browser with `newId()`.
Browser | src/features/test-crud/collection.ts | The new row goes into the collection, so every list on screen shows it at once.
Browser | src/features/test-crud/queries.ts | The mutation names the server function to call.
Browser | src/components/crud/use-crud-mutation.ts | The write engine sends the save, and sends it again after a dropped connection.
Server | src/start.ts | Start's middleware refuses a call from another site.
Server | src/functions/test-crud.ts | `requirePermission` refuses first, then the validator parses with the schema the form used.
Server | src/server/test-crud/service.ts | The service checks its rules, then writes in one transaction.
Database | src/server/db/crud.ts | `insertOnce` writes the row, or finds the one a first send wrote; `withAudit` writes the audit rows in the same transaction.
Browser | src/components/crud/use-crud-form.tsx | The lists read again and show the server's truth; a refusal drops the row and opens the form with its errors.
```

## The form hands the save to a hook

A form in this repository never calls a server function itself. It gives `useCrudForm` its mutations and what to do around them, and spreads what the hook returns into the form.

<!-- code: src/features/test-crud/components/test-crud-form.tsx#form -->

On submit, the hook validates the values with the form's Zod schema, gives the new item an id made in the browser (a UUIDv7, `newId()`), and runs `optimistic.create`: the row goes into the list's TanStack DB collection, so every list on screen shows it, and the form closes. Then it sends the save.

## The mutation names the call

The feature's mutations live beside its queries. Each has a key, so other components can find a save in flight, and a function that calls the server function:

<!-- code: src/features/test-crud/queries.ts#writes -->

## Through the server's guards

The call is a `POST` to `/_serverFn/…`. Before any of the feature's code, Start's request middleware (in `src/start.ts`, the previous lesson) checks that it came from this site: a cross-site call is refused with 403. Then the function's own chain, the same as a read's, with the permission to create:

<!-- code: src/functions/test-crud.ts#create -->

```quiz create-guard
Click the line that refuses a user who may not create.
<!-- code: src/functions/test-crud.ts#create -->
answer: `requirePermission(`

The middleware runs first: `requirePermission("test-crud:create")` answers UNAUTHORIZED to a call without a session and FORBIDDEN to a user without the permission, so the validator and the service never run for them.
```

The validator parses the input with `testCrudCreateSchema`, the very schema the form checked in the browser, so the two can never disagree. The browser's check is for the user; this one is the one that counts.

## The service: rules, then one transaction

<!-- code: src/server/test-crud/service.ts#create -->

`withAudit` runs the change in a transaction and writes its audit rows in the same one, so a change and its record commit together or not at all:

<!-- code: src/server/db/crud.ts#audit -->

## Safe to send twice

A save can fail without an answer: the connection drops after the server committed. The write engine under `useCrudForm` (`useCrudMutation`) tries such a save again, with backoff, and waits while the browser is offline. Sending it again must not make a second item. That is why the browser made the id: the repository inserts with `insertOnce`, which finds the row a first send already made and returns it as a repeat.

<!-- code: src/server/db/crud.ts#insert-once -->

The service then audits and counts nothing the second time (`if (!created.repeat)` above), and the browser gets the same item back.

```quiz sent-twice
The connection drops after the server committed a new item, and the write engine sends the save again. Why is there still one item?
- [ ] The server function remembers the requests it has answered
- [ ] The write engine never sends a create a second time
- [x] The browser made the item's id, and `insertOnce` finds the row the first send made
- [ ] A unique index on the title refuses the second row

The id is made in the browser (`newId()`) and sent with every try. `insertOnce` inserts with that id and, when the row is already there, returns it as a repeat, so the service audits and counts nothing the second time.
```

## Back in the browser

Whatever the answer, the hook then invalidates every Test CRUD query (`invalidate: [testCrudKeys.all]`), so the lists read again and show the server's truth: its `updatedAt`, its images, what the user may do to it. The optimistic row stays, marked as saving, until that read is in, so it never flicks back.

If the server refuses (a refusal, unlike a dropped connection, is never sent again), nothing stays wrong on screen. The collection drops the optimistic row, the form opens again at the address it was submitted from, with what the user typed and each error on its field. A slug someone took a moment ago shows under the slug field; an edit made from an old version shows the stale notice with a Reload button.

The documentation's "Writes" lesson and `docs/guides/state.md` ("Writes") say which writes are optimistic and why.
