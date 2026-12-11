# Data and state

Notes for the module "Data and state": the Query cache and its defaults, reads that wait, the write engine and its hook, the collections, the preferences store, the cursor contract and pacing. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/lib/query.ts#fresh
<!-- lines: all -->

### `export const FRESH`

How long each kind of data counts as fresh. While a query's data is fresh, a read answers from the cache and asks the server nothing.

### `A page's data, the default`

A minute. The server render's data is fresh when the browser hydrates, so hydration asks for nothing, and so is a page you left and came back to a moment later.

### `Settings and limits an admin changes rarely`

Infinity: read once per tab. A query that uses it opts in by setting `staleTime: FRESH.settings`.

### `} as const`

`as const` keeps the two numbers literal and the object read-only.

## src/lib/query.ts#poll
<!-- lines: all -->

### `export const poll`

Options for a query that asks the same question on a timer ("did anything change?"). A query spreads it in: `queryOptions({ queryKey, queryFn, ...poll(15_000) })`.

### `refetchInterval: every`

Query asks again every `every` milliseconds while something on the page reads the query.

### `refetchIntervalInBackground`

Not while the tab is hidden: nobody is looking, and a laptop's battery is spared.

### `refetchOnWindowFocus`

When the tab comes back it asks at once, `"always"`, even if the last answer is still fresh: the timer stopped while the tab was hidden.

### `staleTime: every`

The answer is fresh for one whole interval. So the server render's answer isn't asked again on hydration, and the first tick waits a full interval.

## src/lib/query.ts#failures
<!-- lines: all -->

### `Toasts load with the first one`

The toast library is loaded only when the first toast is shown, so it stays out of the JavaScript every page loads.

### `void import("sonner")`

One fixed `id`: several reads failing at once show one toast, not a stack of them.

### `The browser's word for a request that never got an answer`

Each browser words a dropped connection differently: Chrome says "Failed to fetch", Firefox "NetworkError", Safari "Load failed". All three are a `TypeError`.

### `A bug in the page, not an answer`

What counts as a bug: an error that is none of the expected kinds below.

### `const isBug`

An `AppError` is the server's answer (a refusal or a failure it reported). A quiet ending is a write the user undid or discarded, or one dropped because an earlier write on its rows was refused.

### `!isAppError(error)`

A lost connection is not a bug either. Anything left over is reported.

### `What every failed read and write does in the browser`

The cache-wide error handler: it runs for every failed read, whichever component or loader started it, so no feature writes its own.

### `const onQueryError`

Called by the query cache with the error and the query that failed.

### `typeof window === "undefined") return`

On the server it does nothing: a loader's error reaches the route's error page and the server log by itself.

### `if (isBug(error))`

A bug goes to Sentry, or to the server log when there is no Sentry DSN.

### `query.state.data !== undefined`

The query already had data: the page is showing it, so it keeps it and a toast says the refresh failed. A first load that fails has no data, and the page's error state shows instead.

### `const onMutationError`

A write's failure is the write hook's to show (a toast, a form's fields), so this only reports a bug.

## src/lib/query.ts#focus
<!-- lines: all -->

### `const FOCUS_WAIT_MS`

At most one "the tab is back" per second.

### `let pacedFocus`

Set once the listener is installed. The browser makes one QueryClient per tab, but tests and hot reloads can call `createQueryClient` again.

### `const paceWindowFocus`

Replaces how Query learns that the tab came back into view.

### `if (pacedFocus ||`

Nothing to do on the server, or a second time.

### `focusManager.setEventListener`

Query's focus manager calls this with `setFocused`, and calls the function it returns to stop listening.

### `const settle = throttle(`

Pacer's throttle around the real check: whether the page is visible now.

### `wait: FOCUS_WAIT_MS`

The first switch counts at once (`leading`), the last one in a burst counts when the second is up (`trailing`). Alt-tabbing ten times asks the polls twice, not ten times.

### `window.addEventListener(`

The browser's own event: the tab was shown or hidden.

### `return () => window.removeEventListener`

How Query stops listening.

## src/lib/query.ts#client
<!-- lines: all -->

### `export const createQueryClient`

Called by the router: once per request on the server, once per tab in the browser (`src/router.tsx`). A module-level client would share one user's data with the next request.

### `paceWindowFocus();`

The paced focus listener above, installed before the first query.

### `return new QueryClient(`

The client every loader and component reads through.

### `queryCache: new QueryCache`

Every read's failure goes to `onQueryError`.

### `mutationCache:`

Every write's failure goes to `onMutationError`.

### `defaultOptions:`

What every query gets unless its own options say otherwise.

### `staleTime: FRESH.page`

A minute. Without it, data that just arrived from the server would be stale at once, and hydration would ask for it all again.

### `// A refusal (an AppError`

`isRefusal` is an `AppError` under 500. The same question gets the same "no", so it is never asked again. A lost answer, a timeout or a 5xx gets two more tries.

## src/hooks/use-session.ts
<!-- lines: all -->

### `import { useQuery, useQueryClient }`

The session is a query like any other, read from the cache.

### `import { SESSION_KEY`

The key and freshness live in `src/lib/session.ts`, shared code, so this hook names no feature.

### `The signed-in session, or null`

The root route's `beforeLoad` already read the session on the server and put it in the cache, so the first render has it without a request.

### `It names no feature`

The query has no `queryFn` here. The router gives the key one with `setQueryDefaults`, so a refetch still knows how to read it.

### `export function useSession`

`null` when nobody is signed in.

### `getQueryState(SESSION_KEY)`

When the cache got the session, or undefined when nothing put it there (the portfolio skips the lookup).

### `// useQuery: the root's beforeLoad`

A `useQuery` without `enabled` needs a comment saying why (the standard). This one has both: the comment says why it isn't a suspense read.

### `const { data } = useQuery`

Not `useSuspenseQuery`: on a page that never read the session, suspending would fetch it, and this hook must ask for nothing there.

### `queryKey: SESSION_KEY`

The same key the root wrote to.

### `staleTime: SESSION_STALE_MS`

A minute. After that, focusing the tab reads the session again, so a session revoked elsewhere shows up.

### `enabled: Boolean(loaded)`

Only where the root loaded it: there it stays fresh. Where it didn't, the query never runs and `data` stays undefined.

### `return data ?? null`

Undefined (never loaded) and null (signed out) read the same to the caller.

## src/components/forms/fields/use-async-options.ts
<!-- lines: all -->

### `import { useDebouncedValue }`

Pacer's hook that follows a value after a pause in its changes.

### `import { keepPreviousData, useQuery }`

`useQuery`, because these results are asked for after the user acts, not on the first paint.

### `import { useRef, useState }`

What is typed is the field's own state.

### `import type { AsyncSearch }`

The field's props: the query key and the search function its caller passes.

### `import type { FieldOption }`

An option: a value and its label.

### `The search results for what's typed`

The hook behind the async combobox field: a select whose options come from the server as you type.

### `export function useAsyncOptions(`

Two arguments: what to search, and whether the list is open.

### `{ queryKey, search, debounceMs`

`selected` is the options already chosen, so their labels show before any search.

### `open: boolean`

Whether the dropdown is open.

### `const [query, setQuery]`

What the user typed, as they type it.

### `const [debounced]`

The typed text, changed only after `debounceMs` without typing. The query is keyed on this, so typing "react" asks once, not five times.

### `const results = useQuery(`

The read.

### `queryKey: [...queryKey`

One cache entry per search text: going back to an earlier text answers from the cache.

### `queryFn: () => search(debounced)`

The caller's search, a server function.

### `enabled: open`

The answer to "useQuery needs `enabled`": nothing is asked until the dropdown opens. A closed field on a form costs no request.

### `placeholderData: keepPreviousData`

While a new text loads, the last results stay on screen instead of an empty list.

### `staleTime: 30000`

Results stay fresh for half a minute.

### `const known = useRef`

Every option seen so far, by value. It survives renders without causing them.

### `for (const option of`

So a value chosen from an earlier search still has its label after the results change.

### `return {`

What the field needs: the text and its setter.

### `options: results.data`

The results, empty before the first answer.

### `// Typing ahead of the debounce`

Loading while a request is out, or while the typed text hasn't settled yet.

### `labelOf:`

A value's label, or the value itself when it was never seen.

## src/lib/crud/write.ts#failure
<!-- lines: all -->

### `export type WriteFailure`

Every failed write is one of two kinds, and the engine treats them in opposite ways.

### `How a failed write ends`

The one question the engine asks of an error.

### `export const failureKind`

Takes anything thrown, since a fetch can throw anything.

### `isRefusal(error) && error.reason`

Refused: an `AppError` under 500, the server's "no". It wrote nothing, so the change can be undone at once. The exception is a lost race inside the database (reason `retry`): nothing was written and the same request may succeed, so it is unknown and tried again. Everything else, a 5xx included, may or may not have written.

### `A new row's id, made on the client`

Why a create can be tried again: its id is made before it is sent, so a second try sends the same id and the repository's `insertOnce` makes one row (state.md, "Which writes are optimistic").

### `export const newId`

UUIDv7: its first bits are the time, so ids made one after another sort together, and new rows go to the end of the index.

## src/lib/crud/write.ts#change
<!-- lines: all -->

### `export type OpenChange`

What a write changed on screen, held open until the server answers.

### `The rows it changed, as mark keys`

A mark key is a collection's id and a row's id together: the "saving" and "Not saved" marks are kept by it.

### `created: ReadonlyArray`

The rows it inserted. A list shows these at its top until the refetch places them.

### `The row ids it changed`

The ids alone. One task shown in two collections is two mark keys and one id, and the write queue chains by id.

### `True once DB rolled it back`

A getter, so it is read at the moment it is asked.

### `The server's rows are in the collections`

Called after the refetch: the server's rows replace the change.

### `Put the rows back as the collections had them`

Called on a refusal or a discard.

### `(collection inserts, updates, deletes)`

The whole idea in one function: the change shows now, and stays pending.

### `Pending, not committed`

Because the transaction stays pending, TanStack DB knows which later changes were made on top of it, and undoing it undoes them too.

### `export function openChange`

`change` is the write's `optimistic` callback: it calls `insertRows`, `updateRows` or `deleteRows` on a collection.

### `const transaction: Transaction`

A TanStack DB transaction that doesn't commit by itself (`autoCommit: false`). Its `mutationFn` does nothing: the server call is made by the hook, not by DB.

### `// A change nobody awaits`

A rolled-back transaction rejects its `settled` promise. Nothing awaits it, so the rejection is caught here and ignored.

### `try {`

Runs the change inside the transaction: the collections change at once, and the rows on screen with them.

### `} catch (error) {`

A change that threw halfway is rolled back whole, and the error goes on to the hook.

### `const rows = transaction.mutations`

Every row the change touched, as mark keys.

### `const created = transaction.mutations`

The rows it inserted.

### `return {`

Duplicates removed: an update and a delete of the same row are one row.

### `ids: [...new Set`

The plain row ids.

### `get undone()`

A failed transaction is one that was rolled back.

### `keep: () => {`

Commits it. Its mutation function does nothing, so committing just ends the change: the collections already hold the server's rows by then.

### `undo: () => {`

Rolls it back, and with it every later pending change on the same rows. Only while pending: a change can't be both kept and undone.

## src/lib/crud/write.ts#order
<!-- lines: all -->

### `const tails = new Map`

Per row, a promise that settles when the last write queued on it does.

### `Per row, while writes are queued on it`

The last answer on each row, which the next write chains its version from.

### `once every write queued earlier`

A lock per row. Two writes on different rows run side by side; two on the same row run in order.

### `export function inOrder`

`rows` are the change's mark keys; `job` sends the write.

### `const earlier = rows.flatMap`

The writes still running on any of these rows.

### `const run = (`

Waits for all of them, then runs the job. A row with nothing queued runs at once.

### `for (const row of rows) answers.set`

The answer is kept for the next write on the row, with an earlier version carried over when this answer has none (`carried`, in the next region).

### `return answer;`

The caller gets the answer as it came.

### `const done = run.then(`

The same moment, but never rejecting: a refused write must not stop the writes queued behind it from running (they find `undone` and end themselves).

### `for (const row of rows) tails.set`

This write is now the one the next write on these rows waits for.

### `void done.then(`

When it ends, the maps are cleaned up.

### `// The last write on the row`

Only if no write was queued behind it since: then nothing will read its answer.

### `tails.delete(row);`

The maps stay as small as the writes in flight.

### `return run;`

The caller waits for its own write, and sees its own error.

## src/lib/crud/write.ts#chain
<!-- lines: all -->

### `function carried(`

The answer to remember for the next write on a row.

### `if (!isRecord(earlier)`

Not two objects: keep the new answer as it is.

### `const missing = VERSION_FIELDS`

The version fields the earlier answer had and this one lacks.

### `if (missing.length === 0)`

Nothing lacking: the new answer is complete.

### `const kept: Record`

The new answer with the earlier version copied in. A status change that answers without a version doesn't make the next edit forget the version the edit before it returned.

### `The answer of the write before this one`

What `useCrudMutation` reads before sending a write queued behind another.

### `const isRecord =`

An object, not null.

### `Both kinds of version the app`

`updatedAt` is a timestamp most tables carry; `version` is a counter where edits must never cross (a product's tasks).

### `An edit queued behind another edit`

The problem: two fast edits of one row are both built from the version on screen. The second would reach the server after the first changed that version, and be refused as stale.

### `export function chainVersion`

Gives the write the version the previous write returned, so the server sees an edit of the newest row.

### `if (!isRecord(variables)`

Nothing to chain from or to.

### `if ("id" in variables`

Only from an answer about the same row.

### `const next: Record`

A copy, changed only if a version moves forward.

### `for (const field of VERSION_FIELDS)`

Each version field, in the write and in the previous answer.

### `if (typeof mine === typeof theirs`

Both strings (ISO timestamps compare as text in order) or both numbers.

### `if ((theirs as typeof mine) > mine)`

Only forward: an older answer never takes a version back.

### `return changed ?`

The same object when nothing moved, so nothing else is disturbed.

## src/lib/crud/write.ts#retry
<!-- lines: all -->

### `export type RetryPolicy`

How many tries, and how long between them.

### `Four tries over about seven seconds`

Waits of one, two and four seconds between tries. Tests and the examples pass shorter ones.

### `Resolves once the browser is online`

The browser's online and offline events, as Query's `onlineManager` follows them.

### `onlineManager.isOnline()`

Online: go on at once.

### `: new Promise((resolve)`

Offline: wait.

### `const stop = onlineManager.subscribe`

Told every time the browser's online state changes.

### `if (!online) return;`

Still offline: keep waiting.

### `stop();`

Back online: stop listening and go on.

### `Marks the browser offline when a request failed`

Query's online state starts "online" and changes only on the browser's `online` and `offline` events, so a page opened with no network (an installed app's saved copy) thinks it is online. A failed request and `navigator.onLine` saying "no network" are trusted together; either alone is not (Chromium's `navigator.onLine` can be wrong).

### `Sends a write, trying again`

The other half of "an unknown failure keeps the change": the write is tried again, and only because it is safe to repeat.

### `export async function sendWithRetry`

`send` makes one try; the policy defaults to `RETRY`.

### `const retryer = new AsyncRetryer(`

TanStack Pacer's retryer: tries, waits, tries again.

### `async () => {`

Each try first waits for the network, so time offline uses up no tries.

### `return send().catch(`

A try that failed with no answer while the browser reports no network marks the page offline, so the next try waits for the network instead of being spent.

### `backoff: "exponential"`

Each wait twice the last.

### `baseWait: policy.baseWait`

The first wait, and the longest.

### `jitter: 0.2`

Each wait moved by up to a fifth, so many tabs that lost the server together don't all come back in the same instant.

### `// A refusal ends it at once`

Read before each try: after a refusal the tries allowed are the tries made, so there is no next one. A refusal is the same answer next time.

### `// Throws the error the loop stopped on`

The caller gets the refusal or the last unknown failure, not a wrapped error.

### `return (await retryer.execute())`

The write's answer from the try that worked.

## src/components/crud/use-crud-mutation.ts#options
<!-- lines: all -->

### `export type CrudWriteOptions`

The second argument of `useCrudMutation`. The first is the feature's `mutationOptions` from `queries.ts`.

### `Refreshed after the write, success or not`

The keys read again once the server answers, so totals, other pages and filter options catch up.

### `Changes the list's collection as the write will`

What makes the write optimistic. Without it, the write waits for the server with nothing shown.

### `Right after the change shows`

Close the dialog or leave the page at once: the change is already on screen.

### `Makes the write undoable`

Returns the Undo toast's text. Deletes use it in place of a confirm.

### `Replaces the toast for a failure`

A form passes this, to show a refusal on its fields and open again with its input.

### `How unknown failures are tried again`

Defaults to `RETRY`.

### `Keeps a shown create on this device until it ends`

The outbox (`src/lib/crud/outbox.ts`): the create's input is stored in IndexedDB while it runs, so a page closed or reloaded before the server answered leaves it to be sent from the next page. Only for a create whose server finds a repeat by its id.

## src/components/crud/use-crud-mutation.ts#hook
<!-- lines: all -->

### `export function useCrudMutation<`

`TData` is the server function's answer, `TVariables` its input.

### `options: Omit<UseMutationOptions`

Query's own mutation options, without the three callbacks the hook owns.

### `{ invalidate, optimistic, onChange`

The write's extras, with the default retry policy.

### `const queryClient = useQueryClient();`

The cache, to read the lists again.

### `const db = useOptionalDbClient();`

The page's TanStack DB client, or undefined outside `<DbScope>`.

### `const refresh = () => Promise.all(`

Invalidating a key refetches the queries on screen under it; awaiting it waits for their answers.

### `const write = options.mutationFn;`

The server function call, from `queries.ts`.

### `Sends the write once its rows are free`

The part that runs under the row lock.

### `variables: TVariables,`

The input, Query's context, the open change and the row marks; the last two are undefined for a write that waits.

### `if (!write) throw new Error(`

A mutation without a function is a mistake in the code, caught at once.

### `return inOrder(change?.rows ?? []`

Waits for the earlier writes on the same rows. A write that changes nothing on screen has no rows and runs at once.

### `for (;;) {`

A loop, because Retry starts the same write again.

### `// An earlier write on these rows was refused`

When the write before this one was refused, DB undid this change with it: this write was built on a row that is gone, so it ends quietly.

### `// One row, in one collection or several`

A write about a single row sends the newest version any earlier write on it returned.

### `const sent = oneRow`

Several rows (a bulk write) are sent as they are.

### `if (!change) return write(sent, context);`

A write that waits is sent once, with Query's own handling. A shown change goes on in a `try`.

### `const data = await sendWithRetry(`

Sent with tries for unknown failures.

### `// Still holding the rows`

The lists are read again before the lock is let go. An edit made while that read is out queues behind this write and chains from its answer, instead of from the old version still on screen. Then the answer goes back to the hook, or, below, the error is caught.

### `if (!mark || failureKind(error)`

A refusal, or a change with no row to mark, ends the write: the error goes up and the change is undone.

### `if ((await failed(error, mark))`

The last try failed: the row says "Not saved" and the user picks. Discard ends the write quietly.

### `mark.saving();`

Retry: the row says "saving" again, and the loop sends it again.

### `return useMutation({`

Query's mutation underneath, so `isPending` and `mutateAsync` work as usual.

### `...options,`

The feature's key and its options.

### `// An optimistic write waits for the network itself`

`networkMode: "always"`: Query would hold an offline write back before `mutationFn` runs, and the change wouldn't show. The engine waits for the network itself, inside the try.

### `mutationFn: async (variables, context)`

What Query runs when the write is fired.

### `// Before the change: a deleted row's label`

The Undo toast's text is made while the row is still in the collection.

### `let change: OpenChange | undefined;`

Stays undefined for a write that waits.

### `if (optimistic) {`

An optimistic write: show the change.

### `if (!db) throw new Error("useCrudMutation: an optimistic`

A page that writes optimistically must be under `<DbScope>`; one that isn't is a bug, told plainly.

### `change = openChange(db,`

The rows change on screen now.

### `// The rows say "saving"`

The marks the list shows beside each changed row.

### `if (change) onChange?.(variables);`

The caller's moment to close a dialog: the change already shows. Then the sending starts.

### `// The kept copy of a shown create`

With `outbox`, the input is stored before it is sent. A write that waits keeps nothing: only a shown change is known to be safe to send twice.

### `if (message !== undefined && !(await undoWindow(message)))`

An undoable write waits out its Undo window first. Undo ends it before anything was sent.

### `// Awaited (a shown change's inside`

The send, with the lock and the tries.

### `if (!change) await refresh();`

A write that waits reads the lists after it, so the caller's `onSuccess` sees fresh data.

### `change?.keep();`

The server's rows are in; the change ends. Then the answer goes to the caller.

### /^\s{6}\} catch \(error\) \{$/

Refused, discarded, dropped or failed for good: the rows go back, the lists are read again, and the error goes on to `onError`.

### `} finally {`

The marks go and the kept copy is deleted, whatever happened: it outlives the write only when the page goes first.

### `onError: (error, variables) => {`

How a failure is shown.

### `if (isQuietEnding(error)) return;`

Undone, discarded or dropped: the user did it, or the write before it already said why.

### `if (onFailure) {`

The caller shows it: a form, on its fields.

### `} else if (isStaleError(error)) {`

Someone else saved the row first (a stale CONFLICT): the toast offers to reload the lists.

### `action: { label: m.form_stale_reload()`

Reload reads the lists again, which shows the other person's change.

### `} else {`

Any other failure: a toast with the server's message.

## src/components/crud/use-crud-mutation.ts#endings
<!-- lines: all -->

### `function failed(`

After the last try: a promise the user settles.

### `const decide =`

Either choice closes the toast and resolves.

### `mark.failed(`

The row says "Not saved", with its own Retry and Discard.

### `toastId = toast.error(`

And a toast says it too, with the server's message.

### `duration: Number.POSITIVE_INFINITY`

It stays until the user chooses: the write holds its rows until then.

### `action: { label: m.crud_write_retry()`

The same two choices as the row.

### `The Undo window: a toast with Undo`

How an undoable write waits before it is sent.

### `function undoWindow(`

True: send it. False: the user took it back.

### `const end = (send: boolean)`

Ends the window either way: the timer and the listener go.

### `window.removeEventListener("pagehide"`

Then the toast, and the answer.

### `const flush = () => end(true);`

The window ends with the write sent.

### `// timer: the Undo window`

A fixed delay, not pacing, so a `setTimeout` with its reason (the standard asks for the comment). `UNDO_MS` is five seconds.

### `window.addEventListener("pagehide"`

Leaving the page sends the write at once, so a delete isn't lost because the user navigated away.

### `toastId = undoToast(`

The toast's Undo ends the window with nothing sent.

## src/lib/crud/collection.ts#collection
<!-- lines: all -->

### `type Identified`

Every row a collection holds has a string `id`.

### `The rows of one cached list`

The default way to find the rows in a cached answer.

### `if (Array.isArray(cached))`

A list read whole.

### `if (typeof cached === "object"`

A page of the list contract: its rows are `items`.

### `return [];`

Anything else holds no rows.

### `A TanStack DB collection over a feature's admin list`

Returns a descriptor, not a collection: the page's DB client makes the collection from it (`useCrudCollection`).

### `name: string,`

The collection's name, and the query key whose cached answers it follows: for a list, `thingKeys.lists()`, which every page and search of the list sits under.

### `How to read the rows out of a cached answer`

For an answer that is neither a page nor an array (a project with its tasks inside), the caller says where the rows are.

### `const id =`

The collection's id in DB, prefixed so it can't clash with another kind.

### `const options = collectionOptions(`

DB calls the function with the client when it makes the collection.

### `const cache = queryClientOf(`

The query cache of the page's QueryClient (one DB client per QueryClient).

### `return {`

The collection's id.

### `getKey: (row: Row) => row.id`

A row is found by its `id`.

### `sync: {`

How rows get into the collection: DB calls `sync` once, and it writes rows whenever the source changes.

### `sync: ({ begin, write`

DB's sync primitives: a batch begins, writes rows, commits; `markReady` says the first load is in.

### `let known = new Map`

The rows the collection holds, as last written.

### `const read = () => {`

Reads every cached page into one map of rows.

### `// Oldest first`

Every query under the key: every page and search the cache holds.

### `for (const query of queries)`

The newest copy of a row wins, since it is written last.

### `const gone =`

Rows no cached answer holds any more.

### `// Query keeps an unchanged row's identity`

Query's structural sharing gives an unchanged row the same object after a refetch, so comparing objects is enough to find what changed.

### `if (gone.length === 0`

Nothing changed: no batch.

### `begin();`

One batch for the whole change.

### `for (const [key, row] of changed)`

New rows are inserted, changed ones updated.

### `for (const key of gone)`

Gone rows are deleted.

### `commit();`

The batch lands, and the next read compares against these rows.

### /^\s*read\(\);$/

The first read: the loader's rows are in the collection from the first render.

### `markReady();`

The collection is ready; `useLiveRows` starts showing it.

### `// The cache tells its listeners at once`

Every cache event under the key reads again. Synchronously: the refetch a write awaits is in the collection before the write drops its own change, so nothing flickers.

### `if (matchQuery(`

Only queries under this collection's key.

### `// DB types the descriptor's row`

A cast TypeScript needs, with its reason.

## src/lib/crud/collection.ts#changes
<!-- lines: all -->

### `export function insertRows`

The change for a create, called inside `optimistic`.

### `const fresh =`

A row the list already holds is left alone: a create tried twice doesn't show twice.

### `if (fresh.length > 0)`

The new rows join the collection.

### `leave the list (the ones it holds)`

The change for a delete.

### `const held =`

Only rows the collection holds: a row on no cached page has nothing to remove.

### `if (held.length > 0)`

They leave every cached page at once.

### `in place (a draft, as in Immer)`

The change for an edit: `change` changes a draft of each row.

### /^\s*collection: CrudCollection<Row>,$/

The collection, the ids to change, and the change.

### `for (const id of ids)`

Each id the collection holds is changed through DB's `update`.

## src/lib/crud/collection.ts#per
<!-- lines: all -->

### `export function collectionPer`

Wraps a descriptor maker so each key gets one descriptor, made once.

### `const made = new Map`

The descriptors made so far.

### `return (...key) => {`

Called with the key's parts: a user's id, a workspace, a project.

### `// A newline is in no id`

The parts joined into one string key.

### `let found = made.get(id);`

Made before: the same object comes back.

### `if (found === undefined)`

First time: made and kept. DB keys its collections by the descriptor object, so a new object each render would be a new, empty collection.

### `return found;`

The one descriptor for this key.

## src/components/crud/use-crud-collection.ts#collection
<!-- lines: all -->

### `export function useCrudCollection`

From a descriptor (`thingRows`) to the page's collection.

### `const client = useDbClient();`

The DB client `<DbScope>` provides. Outside it, this throws.

### `// The same collection every render`

`client.collection` makes or finds it. `useMemo` here is for identity, not speed: DB's live queries subscribe to this object (the one place the rules keep `useMemo`).

## src/components/crud/use-crud-collection.ts#live-rows
<!-- lines: all -->

### `The rows Query read (a page`

The list's rows as the page shows them: Query's order and page, each row as the collection has it now. This first signature takes rows that are always there.

### `rows: ReadonlyArray<Row>,`

Then the rows come back always there.

### `The server's rows with the collection's pending`

The same with rows that may be undefined (a read not loaded yet).

### `Without a collection: the rows as they are`

The implementation's signature, the one both overloads share.

### `const live = useLiveQuery(collection)`

A live query over the whole collection: it re-renders when a row changes.

### `const creating = useSelector(`

The ids this tab is creating in this collection, from the write marks store. `sameIds` stops a re-render when the list didn't change.

### `if (!rows || !live.isReady) return rows;`

On the server and in the hydrating render, the collection isn't ready: Query's rows render, which are the same rows, so the HTML matches.

### `const onPage = new Set`

The ids on this page.

### `const created = creating.flatMap`

Rows being created that aren't on the page yet, from the collection.

### `const current = rows.flatMap`

Each row of the page as the collection has it: edited if an edit is pending, left out if it was deleted.

### `return created.length > 0`

New rows first, at the top, until the refetch puts them where they belong.

### `const sameIds =`

Two id lists, same ids in the same order.

## src/components/layout/db-scope.tsx
<!-- lines: all -->

### `import { DbProvider }`

TanStack DB's React provider.

### `import { useQueryClient }`

The page's QueryClient: DB's client is made per QueryClient.

### `import { useRouter }`

To know whether this render is on the server.

### `import type { ReactNode }`

The children's type.

### `import { dbClientFor }`

Finds or makes the DB client for a QueryClient (`src/lib/tanstack-db.ts`).

### `TanStack DB for the pages below it`

Only the layouts that write optimistically mount it, so only their pages load DB's code. A bundle check fails if DB ever reaches the other pages.

### `export function DbScope`

Wraps a layout's pages.

### `const queryClient = useQueryClient();`

One per request on the server, one per tab in the browser.

### `const router = useRouter();`

The router of this request.

### `const client = dbClientFor(`

One DB client per QueryClient, so two requests on the server never share rows.

### `router.isServer ?`

On the server, the client is cleaned up when the page has rendered; in the browser it lives as long as the tab.

### `return <DbProvider`

Every page below reads its collections from this client.

## src/lib/stores/preferences.ts#parse
<!-- lines: all -->

### `export const parsePreferences`

Cookies in, preferences out. The server calls it with the request's cookies, the browser with `document.cookie`.

### `const theme = z.enum(THEMES)`

Each cookie is untrusted input, checked against the values it may hold. `safeParse` never throws.

### `const tables = tablesSchema`

The tables' settings are JSON in one cookie: a table id each, its page size, hidden and shown columns, and density.

### `const consent =`

Only a stored choice is a choice: "unset" is never written.

### `return {`

A value that failed its check falls back to the default.

### `sidebarCollapsed:`

Anything but "collapsed" is open.

### `tables: tables.success`

One bad entry fails the whole cookie, and the tables start over.

### `analyticsConsent:`

No valid choice: the consent banner shows.

### `singleKeys:`

On unless turned off.

## src/lib/stores/preferences.ts#cookie
<!-- lines: all -->

### `export const writePreferenceCookie`

How a preference outlives the tab: a cookie the server reads on the next request.

### `if (typeof document === "undefined")`

Only in the browser.

### `const secure =`

`Secure` on HTTPS, left off on `http://localhost` (where a secure cookie wouldn't be kept).

### `// biome-ignore`

A lint rule asks for the Cookie Store API, which Firefox and Safari lack; the comment says why it is set aside. A year, the whole site, sent with same-site navigations.

## src/lib/stores/preferences.ts#store
<!-- lines: all -->

### `export const createPreferencesStore`

Made by the router from the request's cookies (`src/router.tsx`): one per request on the server, one per tab in the browser.

### `createStore(initial, ({ setState, get })`

A TanStack Store with actions: the state and the functions that change it, together.

### `const persistTables =`

The tables' cookie, written from the current state.

### `return {`

The actions: each changes the state and writes its cookie, so the next server render agrees.

### `setTheme: (theme: ThemePreference)`

The new state, then its cookie. Components reading the theme re-render.

### `setAccent: (accent`

The three presets, the text size and motion work the same way. The root sets them on `<html>` as data attributes the stylesheet reads.

### `setSidebarCollapsed: (sidebarCollapsed`

Stored as "collapsed" or "open".

### `"unset" brings the banner back`

Setting "unset" deletes the cookie rather than storing it.

### `Single-key shortcuts on or off`

Only "off" is written: the default can change later and reach everyone who never chose.

### `One table's rows, compact or comfortable`

Through `withTable`, which keeps the tables' cookie under the browser's 4 KB limit by forgetting the tables changed longest ago.

### `setTablePageSize:`

The same for the page size.

### `is remembered as shown, the others as hidden`

Only what differs from the column's default is stored.

### /^\s*setState\(\(state\) => \(\{$/

The new state, built from the old.

### `tables: withTable(state.tables, tableId, (t) => {`

`t` is this table's current settings.

### `const hidden = new Set`

Sets, so a column is never listed twice.

### `if (visible) hidden.delete`

Shown: no longer hidden. Hidden: listed only for a column visible by default.

### `if (visible && defaultHidden)`

A column hidden by default is listed as shown when the user shows it, and unlisted otherwise.

### `const next = { ...t, hiddenColumns`

The table's settings with the new hidden list.

### `return shown.size > 0`

The shown list only when there is one, capped at fifty as the cookie's check allows. Then the cookie is written.

## src/lib/stores/use-stores.ts#hooks
<!-- lines: all -->

### `export const usePreferencesStore`

The store lives in the router's context, so each request gets its own and no module holds one user's preferences.

### `Subscribes to a slice of the preferences`

Every preference hook reads through this one.

### `useSelector(usePreferencesStore(), selector)`

TanStack Store's selector hook: the component re-renders only when what its selector returns changes.

### `The theme preference and its setter`

A small hook per preference, so a component reads one name and not the store.

### `const store = usePreferencesStore();`

For its actions.

### `return { theme:`

The value, subscribed, and the action that changes it.

## src/lib/crud/schema.ts#feed
<!-- lines: all -->

### `export function feedSchema`

A feed's URL contract, made from the feed's filters.

### `limit = 30`

Rows per page, thirty unless the feed says otherwise.

### `filters: TFilters;`

The filters are Zod fields, kept exact in the types so the search's type knows them.

### `const params = { q: searchParam()`

The params: a search text, the feed's filters, and `after`, the cursor. No page number and no sort: a feed is read newest first.

### `const search = z.object(params)`

The route's `validateSearch`: `z.object`, not strict, because links carry extra params (utm tags).

### `return {`

The contract's parts.

### `What the feed function receives`

The server function's input: strict, the same params. An `after` the server didn't make reads as the first page.

### `Every param at its default`

So a link with every param at its default is a plain address.

### `What "Clear all" resets`

The search text and the filters. A new search starts again at the newest.

### `Rows per page`

The server reads one row more than this, to know whether a next page exists without counting.

## src/lib/list/feed.ts#options
<!-- lines: all -->

### `export const feedQueryOptions`

A feed's query options: the feature's key, the search and the function that reads a page.

### `queryKey: TKey;`

`read` is the server function call, given the search with a cursor.

### `}): LoaderFeedOptions`

Infinite query options: one cache entry holding every page read so far.

### `infiniteQueryOptions<`

The page type, the error, the pages together, the key and the cursor's type, then the options.

### `queryFn: ({ pageParam })`

Each page is the search with its own cursor.

### `initialPageParam: search.after`

The first page starts where the URL says: a "More" link opened without JavaScript lands on the right page.

### `getNextPageParam:`

The next cursor, from the last page read. `undefined` means there is no next page.

## src/lib/list/feed.ts#load
<!-- lines: all -->

### `export function loadFeed`

The loader's body for a feed, with `loadList`'s two rules.

### `cause: "enter"`

The router's cause: entering the page, staying on it with a new search, or preloading it.

### `if (cause === "stay")`

The search changed on the page.

### `queryClient.infiniteQuery(options).catch(noop)`

Started, not awaited: the page stays, showing the old rows dimmed, until the new ones arrive.

### `return queryClient.infiniteQuery({`

Entering, and on the server: awaited, from the cache when it has the pages, so the page renders complete.

## src/hooks/use-feed.ts
<!-- lines: all -->

### `import { type InfiniteData`

Query's infinite query, and `keepPreviousData` to keep the rows while a new search loads.

### `import { useRouterState }`

To know when a navigation is pending.

### `import type { LoaderFeedOptions }`

The options `feedQueryOptions` makes.

### `import type { CursorPage }`

A page: its `items` and its `nextCursor`.

### `Where a feed goes on`

What `<FeedList>` needs for its "More" button.

### `The next page's cursor (`

The link's `?after=`, which works without JavaScript.

### `Adds the next page below`

The click's handler, with JavaScript.

### `The next page is on its way`

The button says so while it loads.

### `Reads a feed loaded with`

The read side of the cursor contract.

### `export function useFeed<`

Takes the same options the loader loaded.

### `// useQuery: the loader loaded the first page`

Why not a suspense read: a new search would suspend, and the page would show its pending screen instead of the old rows. The loader already loaded the first page, so the first render asks for nothing.

### `...options,`

The feed's key, function and cursors.

### `placeholderData: keepPreviousData`

While a new search loads, the old pages stay.

### `const navigating =`

A navigation in flight also counts as busy.

### `const pages = query.data?.pages`

Every page read so far.

### `const after = pages?.at(-1)`

The last page's cursor, or null after the last page.

### `const more: FeedMore | null =`

No "More" while placeholder rows show: their cursor belongs to the old search.

### `return {`

What the page renders.

### `items: pages?.flatMap`

Every page's rows in one list.

### `busy: query.isPlaceholderData`

Busy while old rows stand in for a new search, or the router is navigating.

### `error: query.error`

The error, if the last read failed, and the "More" state.

## src/components/data-display/feed-list.tsx#more
<!-- lines: all -->

### `{more ? (`

No more pages, no button.

### `<SearchLink`

A real link: the current address with one search param changed.

### `patch={{ after: more.after }}`

Without JavaScript, it opens the next page by its cursor.

### `onClick={(event) => {`

With JavaScript, the link is not followed: the next page is read and added below, and the focus stays on the button.

### `if (!more.loading) more.load();`

One request at a time.

### `aria-busy=`

A screen reader hears that it is loading.

### `className={cn(buttonVariants`

A link styled as a button, dimmed while it loads.

### `{more.loading ? m.pagination_loading_more()`

"Loading…" or "More", both from the message files.

### `</SearchLink>`

The end of the button.

## src/components/layout/pacing-provider.tsx
<!-- lines: all -->

### `import { PacerProvider }`

Pacer's React provider: defaults for every pacing hook below it.

### `import type { ReactNode }`

The children's type.

### `The app's defaults for TanStack Pacer's hooks`

Mounted once in the root route. A hook that names its own `wait` uses it; these are the values to reach for, listed by need.

### `export function PacingProvider`

Wraps the whole app.

### `return (`

The provider around the app.

### `defaultOptions={{`

One entry per kind of pacing.

### `debouncer: { wait: 250 }`

Debounce: act once typing pauses for a quarter of a second.

### `throttler: {`

Throttle: at most every 100 ms, with the first call at once and the last when the burst ends.

### `asyncQueuer:`

Queues: three jobs at a time.

### `{children}`

The app.

## src/hooks/use-paced-refresh.ts
<!-- lines: all -->

### `import { useThrottledCallback }`

Pacer's throttle as a hook.

### `How long a burst of events is gathered`

One second.

### `A reload that events may ask for`

For reloads that something other than the user starts: a poll that saw a change, a realtime message, the tab's focus.

### `The user's own write still refreshes directly`

A save the user made must show at once; it is one call, not a burst.

### `export function usePacedRefresh`

Returns a function to call as often as events come.

### `return useThrottledCallback(`

The reload, throttled.

### `{ wait, leading: true, trailing: true }`

At once on the first event, then at most once per `wait`, and once more after the last, so the last change is never missed.

## src/hooks/use-rev-refresh.ts
<!-- lines: all -->

### `import { useEffect, useRef }`

An effect that reacts to a new `rev`, and a ref for the one seen before.

### `import { usePacedRefresh }`

The paced reload above.

### `Freshness without websockets`

A product's server bumps a counter, its `rev`, on every change. The page polls the `rev` (a cheap query with `poll`) and reloads its data only when it moved.

### `export function useRevRefresh`

`rev` is the polled answer, `refresh` reloads the page's data, `shown` is the rev the data was read at, when the loader knows it.

### `const paced = usePacedRefresh(refresh)`

The reload, paced: the poll, the tab's focus and one's own write may all find the same move.

### `const seen = useRef`

The last rev seen, without re-rendering.

### `useEffect(() => {`

Runs when a new rev arrives. Not a first-paint fetch: it reacts to a poll's answer.

### `if (rev === undefined) return;`

No answer yet.

### `const since = shown ?? seen.current`

Compared against the rev the data was read at, or else the last rev seen. The first answer is then the baseline.

### `if (since !== undefined && rev > since)`

Revs only go up: a larger one means something changed since the data was read.

### `}, [rev, shown, paced]);`

Runs again when any of them changes.

## src/lib/job-queue.ts
<!-- lines: all -->

### `import { AsyncQueuer }`

Pacer's queue for async work.

### `Adds a job to a queue and resolves`

The queue's shape: give it a job, get the job's own promise.

### `jobs at a time, in the order they were added`

A queue with a limit on how many run together.

### `A job that rejects rejects its own promise`

One failed upload doesn't stop the others.

### `export function createJobQueue`

Make one per kind of work, with its limit.

### `// The queued item is the job with its promise attached`

Pacer's queue runs each item with `run`. The items never reject, so the queue never stops on an error.

### `return <T>(job`

The function callers use.

### `new Promise<T>((resolve, reject)`

The job's own promise, settled when the job ends.

### `queue.addItem(() =>`

Queued: it starts when a slot is free.

### `// A job that throws before returning a promise`

`done(job())` turns a job that throws at once into a rejected promise too, then settles the caller's promise with the result.

### `// Pacer 0.23.1 starts a job added`

A workaround with its reason: the queue looks at its free slots only when a job ends.

### `if (activeItems.length < concurrency`

A slot is free and a job waits: stopping and starting makes the queue fill the slot now.

### `queue.stop();`

The running jobs are not touched.
