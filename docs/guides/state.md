# State: Query, DB, Store, Form, the URL, and pacing

Pick the tool by what the state is (decision 0064). Examples: `/dev/examples/loader-query`, `/dev/examples/optimistic`, `/dev/examples/preferences`, `/dev/examples/filters`.

| State | Tool | Example |
| --- | --- | --- |
| Server data you read | **TanStack Query**: `queryOptions` in `features/<name>/queries.ts`, `ensureQuery` in loaders, `useSuspenseQuery` in components | `/dev/stack`, the session (`sessionQueryOptions`) |
| Server data you edit in the admin | Query reads; writes through `useCrudMutation` and the write engine ("Writes" below, crud.md), optimistic in the list's **TanStack DB** collection (`crudCollection`, 0294): on every cached page at once, rolled back on refusal, tried again after a lost answer | Test CRUD's create, edit, publish and delete; `/dev/examples/optimistic` |
| Server data an app or a product edits | The same: Query reads, `useCrudMutation` writes, a `crudCollection` per user, workspace or project (`collectionPer`; 0321, 0324). TanStack DB's query collections are not used (0324) | Habits' check-ins, Taskline's board, backlog and task panel |
| UI preferences that persist | **TanStack Store** (`src/lib/stores`), saved in cookies | Theme, admin sidebar, table page size and hidden columns, analytics consent |
| Values being typed | **TanStack Form** ([forms.md](forms.md)) | Every form |
| Shareable view state | **URL search params** ([search-filters-masking.md](search-filters-masking.md)) | Filters, sort, page, an open dialog (`?edit=…`) |
| One component's local state | `useState` | A popover, password visibility |

Rules of thumb:
- Never copy server data into a Store. Query or DB own it.
- Read-only pages don't need DB.
- If a link should reproduce the view, keep the state in the URL.

## Query

- **Keys:** one keys object per feature from `createCrudKeys(name)` (`.all`, `.lists()`, `.list(input)`, `.details()`, `.detail(id)`), so one `invalidateQueries({ queryKey: thingKeys.all })` refreshes everything the feature shows.
- **Writes:** `mutationOptions` in `queries.ts` (a key and the server function), run with `useCrudMutation(options, { invalidate, optimistic })` or by a form's `useCrudForm` ([crud.md](crud.md), "Writes").
- **Defaults** (`src/lib/query.ts`, 0306):
  - **Freshness by kind** (`FRESH`): a page's data 60 s (`FRESH.page`, the default: hydration asks for nothing); settings and limits an admin changes rarely once per tab (`FRESH.settings`).
  - **A poll** spreads `poll(every)` into its options: asked again every interval while the tab is visible and when it comes back, and its first answer is the server render's, fresh for a whole interval, so the first tick waits. Taskline's unread count and project `rev` and Kharcha's `rev` are polls; Taskline's `rev` is also asked again the moment its live channel says it moved (0383), and polled only every minute while it's connected.
  - **Retries:** a refusal (an `AppError` under 500) is never tried again; a lost answer, a timeout or a 5xx is tried twice more, as the write engine does.
  - **Every failure, whoever asked** (the caches' `onError`, browser only): an error that is not the server's answer (a bug) is reported (Sentry, or the server log without a DSN); a read that failed behind a page already showing its data says so once ("Couldn't refresh"), and the page keeps the old data. A first load's failure is the page's error state.
  - **Coming back to the tab** asks the polls again, once a second at most however often the tab is switched (Pacer's throttle on Query's `focusManager`).
- **The session** is read with `useSession()` (`src/hooks/use-session.ts`): the root's `beforeLoad` put it in the cache, and a section that skips the lookup (the portfolio) reads null without asking. It reads by the key (`SESSION_KEY`, `src/lib/session.ts`) and the router gives that key its `queryFn` (`setQueryDefaults` in `src/router.tsx`), so shared code reads the session without naming the auth feature (0318). Permissions are `useCan`/`<Can>` (`src/hooks/use-can.ts`), signing out `useSignOut` (`src/hooks/use-sign-out.ts`), dropping the auth cache `refreshAuth` (`src/lib/session.ts`). Signing out and signing in also drop every cached read nothing on screen uses (`forgetUnusedReads`, 0357): loaders read with `staleTime: "static"`, so the last user's rows would be served again to the next one in the tab.
- **Per request:** one QueryClient per request on the server, dehydrated into the HTML by `@tanstack/react-router-ssr-query`.

## Writes (the engine)

### Which writes are optimistic

An optimistic write is a prediction: the page shows the result while the server decides, and the server still validates and authorizes everything. Before sending, the client runs the same Zod schema and checks what it can know (the permission through `useCan`, quotas and counts from the loader's data, uniqueness through the async validators), so a refusal is rare; it never replaces a check.

- **Optimistic is the default** (class `optimistic`). It is safe because a create sends a client id (UUIDv7, so sending it twice makes one row), a refusal rolls back while an unknown failure retries, one write at a time runs per row, what only the server knows shows as pending until the refetch (where the rule is shared code the client computes it, as Kharcha's money core does), and a delete is optimistic with Undo.
- **Not optimistic** (wait for the server, show progress): `credentials` (signing in and up, passwords, two-factor, OAuth, revoking sessions); `irreversible` (a purge, deleting an account, sending an email or an invite, imports and exports, calls to Lichess, TMDB or Cloudinary for the user; a move on the board shows at once); `access` (roles, permissions, bans, blocks, suspensions: shown at once but marked pending until the server confirms, because an admin must not believe a ban that didn't land).
- **Reads stay Query's and server-rendered** (0294). Local-first sync is out of scope; offline, an installed section shows the pages it saved (0470), and Kharcha keeps its expenses and payments made offline until they are sent (the outbox below, 0474).

### The engine

The rule above in code (decision 0304): `src/lib/crud/write.ts` (no React), `src/lib/crud/write-marks.ts` (what rows show), run by `useCrudMutation` and `useCrudForm`. `/dev/examples/optimistic` shows every case.

- **The change shows at once** in a TanStack DB transaction left pending until the server answers (`openChange`). Its rows are marked "saving" (`writeMarks`; `DataTable`'s `rowMark` shows `WriteMark` beside the row's name). Success: the lists are read again, then the change ends and the server's rows remain. Pending, not committed: undoing one change undoes the later pending changes on the same rows (DB's cascade), which is how a refused write drops the writes queued on it (`WriteDropped`).
- **Two kinds of failure** (`failureKind`): *refused* is an `AppError` under 500 (validation, forbidden, conflict, quota): the rows go back at once and a toast says why, or a form opens again with its input and field errors. *Unknown* is anything else (fetch failed, a timeout, a 5xx, and a CONFLICT with reason `retry`, a lost race that wrote nothing; RATE_LIMITED stays a refusal, as its windows of a minute to a day outlast the tries, 0357): the change stays, and `sendWithRetry` (Pacer's `AsyncRetryer`) tries again, 4 tries over about 7 seconds (`RETRY`). While the browser is offline a try waits for the network (Query's `onlineManager`), so time offline uses up no tries. After the last try the row says "Not saved" and a toast that stays offers Retry and Discard; the write holds its rows until the user picks one.
- **One write at a time per row** (`inOrder`, keyed by the rows the change touched): a write waits for the earlier writes on any of its rows; writes on other rows don't wait. An edit queued behind another sends the version that one returned (`chainVersion`: `updatedAt` or `version`, only forward), so two fast edits chain instead of conflicting. One row shown in several collections (a Taskline task in its panel and its views) is still one row: a change of one id (`OpenChange.ids`) chains from the newest version any of its rows was given (0388). A lock per row and not a Pacer queue: a bulk write waits on several rows, which one queue per row can't say. The lock is held until the lists are read again (0305), so an edit made in that gap queues too and still chains; a row keeps the last version it was given through a write that answers without one (a last-write-wins field change of a versioned row).
- **Undo** (`undo` on the hook): the change shows with an Undo toast for `UNDO_MS` (5 s), and the write is sent when the window ends or the page is being left (`pagehide`). Deletes use it instead of a confirm.
- **A delete sent again after it landed** finds nothing and answers NOT_FOUND, which means it did its job: a delete's `mutationFn` ends with `.catch(deletedAlready)` (`src/lib/crud/write-endings.ts`, 0321) so its row never comes back.
- **Only optimistic writes are tried again.** A write with no `optimistic` waits for the server (Query's own pause while offline) and fails once, as before: only a write whose change shows is known to be safe to repeat (crud.md, "Writes", says what makes it so).
- **On the products (0305, 0324):** a Taskline task's panel reads its task through a collection of the open tasks (`taskDetailRows`), and every write of the panel (the fields, the status, the checklist, the title and description, its time, its subtasks, the trash) goes through the task's queue, so fast edits never conflict with each other. Taskline's views write through `useProjectTaskWrites` over the project's tasks, its backlog and milestones through their own hooks; a write that changes one row with another row's answer (a subtask, shown in its parent) answers with no version, or the parent's next edit would chain from the wrong one (`createSubtask`). A Kharcha group's page reads its thread through a collection (`groupThreadRows`): an expense saved from the dialog shows at once as the server will write it, and the group's balances with it, computed by the money core (`predictGroup`); since 0328 payments and comments too, in a friend's thread as well (`predictFriend`), on Spend and on the expense's panel, through one module of places (`threads/lib/places.ts`); since 0329 every other Kharcha write too (a group itself and its members, Home's to-dos and updates, the profile, budgets, recurring expenses, the lists), each over a collection of the query its page loads; kharcha.md, "Writes and what shows at once". Marquee's since 0333: the saved lists, a title's marks, Continue, History, profiles and the bell, `<DbScope>` in its frame (marquee.md, "Writes and what shows at once"). Chaal's since 0336: an analysis saved or deleted, the history's delete and a session's preferences (one row, read by every board through the frame), every call to Lichess waiting (chaal.md, "Writes and what shows at once").
- **A product's settings and menus (0325):** a panel that reads part of a query it already loads (a project's statuses, labels, fields; the project itself as a one-row collection) writes through a collection over that part, so the frame and the panel show one change. A dialog shared with the admin, whose writes wait, takes the product's optimistic writes with `shows: true` and the open dialog from its caller (`editing`, `onEditing`), so a refusal can open it again; Taskline's fields and automations editors do. A list whose rows have no `id` (project members, keyed by `memberId`) maps them once per answer row (a `WeakMap`), so unchanged rows keep their identity.
- **The writes not yet on the hook** say their class above them ("Which writes are optimistic") (`// write: optimistic | credentials | irreversible | access`, the `write-class` rule); `pnpm standard --list write-path` prints each with its class, for the layer tasks that convert them.
- **Where a created row shows:** at the top of the page you are on, "saving", its `serverOnly` columns "…", until the refetch places it, possibly on another page (`useLiveRows` reads `createdIds`).
- **Kept on this device: the outbox (0474).** A create whose service finds a repeat by its id can pass `outbox: keepCreate(kind, userId)` (`src/lib/crud/outbox.ts`; Kharcha's expenses and payments through `keepKharcha`). Its input goes to IndexedDB (`app-outbox`) when the change shows and is deleted when the write ends, whatever the ending; it outlives the write only when the page goes first (a reload, a closed tab, an installed app swiped away). The write holds the entry's Web Lock (`outbox:<id>`), which the browser frees with the page. A page's `useOutbox(userId, senders, report)` (`src/components/crud/use-outbox.ts`) sends the entries nobody holds, oldest first, through each kind's server function: when it opens, when the network is back, when the tab is shown again, and every 30 s while some wait; one tab at a time (`outbox:send`, taken only if free). A send that lands or is refused deletes the entry (`report` says which: Kharcha refreshes and toasts, or says why it wasn't saved); an unknown failure keeps it and the rest wait. Private: an entry names its user, only that user's are sent or shown, the next person to sign in drops another's, signing out and deleting the account delete them all (`clearSavedData`), and a session that merely ended keeps them for the same person's next sign-in. Kharcha's card (`OutboxCard`) lists them while offline, and online only those that failed to send, each with Discard (asked first) unless a write holds it.
- **A page opened offline (0474):** Query's `onlineManager` starts online and only follows the `online` and `offline` events, so a saved page opened with no network counted itself online and spent its tries. `noteOffline` (in `sendWithRetry` and the outbox's send) marks it offline when a request failed with no answer from the server while `navigator.onLine` is false; the `online` event undoes it. `navigator.onLine` alone is not trusted (Chromium has false negatives, the reason Query stopped reading it).
- **Not done:** a prompt before leaving while a write is out (Playwright dismisses `beforeunload` and the e2e flows navigate right after writes), and keeping edits and deletes across a reload (only the outbox's creates are kept, since a create alone is safe to send from another page by its id). Any other write cut off by closing the tab is lost unless its request already reached the server.

## DB (the rows a write changes)

One rule (0324): every collection is a `crudCollection` (`src/lib/crud/collection.ts`) over cached queries, which `useCrudMutation` changes optimistically. The page reads Query (the loader's `ensureQuery`, then `useSuspenseQuery`) and shows the rows as the collection has them through `useLiveRows`, so the server renders the Query rows and the browser hydrates the same ones. **Admin lists** (0294): one descriptor per list, holding every cached page; crud.md has the pattern. **The showcase apps** (0321) and **Taskline** (0305, 0324): one descriptor per user, workspace or project through `collectionPer`, and a `rowsOf` that picks the rows out of an answer that is neither a page nor an array (Habits' overview; a Taskline project's tasks, sprints and milestones, each a collection over the one project query). A dialog closes when the change shows and opens again with the input and the error on a refusal (`RefusedSave` and `CrudFormReturned`). Query collections (`queryCollectionOptions`, with their own write handlers) were a second write path and are gone with their package (0324).

```ts
// features/taskline/board/collection.ts
export const projectTaskRows = collectionPer((userId: string, ws: string, key: string) =>
	crudCollection<TaskSummary>(`taskline-tasks:${userId}:${ws}:${key}`, tasklineKeys.projectTasks(userId, ws, key), (cached) =>
		(cached as ProjectTasks | undefined)?.tasks ?? [],
	),
);

// the view
const { data: project } = useSuspenseQuery(projectTasksQueryOptions(userId, ws, key));
const tasks = useLiveRows(useCrudCollection(projectTaskRows(userId, ws, key)), project.tasks);
```

- **Where it's available (0189):** only below `<DbScope>` (`src/components/layout/db-scope.tsx`): the admin's layout (`src/routes/_admin.tsx`), the `_apps`, Taskline and Kharcha layouts (Kharcha's since 0328), Marquee's and Chaal's frames (0333, 0336) and `/dev/examples/optimistic` mount it. The router doesn't, so DB's runtime isn't in other pages' JavaScript; `scripts/check-bundle.ts` fails if it ever is. A route file must not import a collection module (route options are in every page, 0151): keep what a loader needs in `queries.ts`.
- **A row a write names by something else** (Taskline's writes send a task's reference, not its id): the hook finds the row in the collection (`tasks.toArray.filter((row) => row.ref === ref)`), as `useProjectTaskWrites` does.
- **Per request:** one DbClient per QueryClient (`dbClientFor`, `src/lib/tanstack-db.ts`), so server requests never share rows; `DbScope` cleans it up when the server render ends.
- **A collection comes from the client** (`useCrudCollection`, or `db.collection(…)` inside a write), never from `createCollection`. TanStack DB 1.0 renders a live query's rows on the server only when its collection was materialized through `DbClient.collection`, and throws otherwise ("SSR cannot render server-only live-query rows", 0373); `tests/components/crud/use-crud-collection-ssr.test.tsx` renders a list on the server.

## Pacing (debounce, throttle, queue)

TanStack Pacer is the one way (0299; `/dev/examples/pacing`). `PacingProvider` at the root holds the defaults: debounce 250 ms, throttle 100 ms with a first and a last call, queues three at a time.

| Need | Use |
| --- | --- |
| A search that waits for a pause in typing | `const [settled] = useDebouncedValue(typed, { wait: 250 })`, then a query keyed by `settled` |
| One action after a pause (the filter bar's URL entry) | `useDebouncer(fn, { wait })`: `maybeExecute()`, `cancel()` |
| A handler that fires on every frame (scroll, resize, drag) | `useThrottledCallback(fn, { wait: 100 })` (`Rail`'s edges) |
| A reload that events ask for (a poll that found a moved `rev`, realtime messages, focus) | `usePacedRefresh(refresh)` (`src/hooks/use-paced-refresh.ts`): at once, at most once a second, and once more when the burst ends. Taskline's and Kharcha's freshness use it through `useRevRefresh(rev, refresh, shown?)` (`src/hooks/use-rev-refresh.ts`, 0313): reload when the polled `rev` is past the one shown, or past the poll's first answer |
| Work that must not all start at once | `createJobQueue(concurrency)` (`src/lib/job-queue.ts`): uploads go three at a time, Chaal's Lichess lanes are queues of one |
| A write tried again after a lost answer | the write engine's `sendWithRetry` (Pacer's `AsyncRetryer`), through `useCrudMutation` ("Writes" above) |
| A check while typing in a form | the form's own `onChangeAsyncDebounceMs` (`slugValidators`, `availabilityValidators`): TanStack Form paces it |

- **The user's own write refreshes directly,** not through `usePacedRefresh`: it is one call and must not wait.
- **Not Pacer's:** a delay that is no debounce (a toast that leaves, a request's timeout, a clock's tick) stays a `setTimeout` or `setInterval` with a `// timer: <reason>` comment. Limits that every server instance must share stay in Postgres (`src/server/http/rate-limit.ts`): Pacer's rate limiter is in memory.
- **A queue fills its free slots at once.** Pacer 0.23's `AsyncQueuer` starts a job added while another runs only when one finishes; `createJobQueue` makes it look again (`tests/unit/job-queue.test.ts` holds it to that).

## Store (preferences)

- **Hooks:** `useTheme()`, `useSidebar()`, `useTablePreferences(tableId, { pageSize })`, `usePreferences(selector)`.
- **Actions** update the store and the cookie together.
- **The server reads the cookies** on every request, so the first byte already has the user's theme, sidebar and page size: no flash, no hydration mismatch (0065).
- **Cookie values are untrusted:** they're parsed with Zod, and invalid ones fall back to the defaults.
