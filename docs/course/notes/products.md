# The products as case studies: teams, freshness and public pages

Notes for the module "The products as case studies", its lessons on roles inside a team, pages that stay fresh and public pages from the admin's rows: the request's memo and its work after the answer, the sitemap, and the products' parts of each. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/server/http/request-scope.ts#memo
<!-- lines: all -->

### `once per request for`

The doc comment: one computation per key in a request, the same promise for every later call, and a failure not kept.

### `export const requestMemo`

The key names what is computed; the function computes it.

### `const scope = storage.getStore();`

The request's scope, from Node's `AsyncLocalStorage`: every async step of the request sees it.

### `if (!scope) return compute();`

Outside a request (a script, a test, a job), nothing to keep it in: compute.

### `const cached = scope.memo.get(key)`

The promise an earlier call left, if any, given back as it is: a read still running is shared, not repeated.

### `const promise = compute();`

The first call computes, and its promise is kept for the key.

### `promise.catch(`

A failure removes it, so the next call tries again. The `catch` also keeps the rejection from being unhandled here; the caller still gets it from the promise returned.

### `return promise;`

The same promise the memo holds.

### `for a read that only a request which writes nothing may share`

The doc comment of `readMemo`: shared in GET and HEAD, computed every time in any other request. The `@public` tag keeps knip from asking why a product's code is its only user.

### `export const readMemo`

The same signature as `requestMemo`.

### `const method = storage.getStore()?.method;`

The request's method, which the scope recorded when the request came in.

### `return method === "GET"`

A read's request shares through `requestMemo`; a write's computes each time.

<!-- taskline:start -->
## src/server/taskline/access.ts#levels
<!-- lines: all -->

### `How much a caller may do in a project`

The doc comment: the levels in order, and what `contribute` means.

### `const LEVELS =`

From none to manage, as a tuple of literal strings.

### `type Level =`

One of them.

### `const rank =`

A level's place in the list: comparing ranks compares levels.

### `const highest =`

The highest of several levels; none at all is `"none"`.

### `const PROJECT_ROLE_LEVEL`

What each project role gives: a lead manages, a member edits, a contributor contributes, a viewer comments.

### `const adminLevel =`

What the admin's roles give in the team: `taskline:manage` is a lead everywhere, `taskline:read` reads everything, anything else nothing.

## src/server/taskline/access.ts#workspace
<!-- lines: all -->

### `names (the team's slug, or`

The doc comment: what the resolver returns, who gets NOT_FOUND, and why it is memoized.

### `export function resolveWorkspace(`

The key holds the caller and the workspace: two users in one request never share an answer.

### `async function readWorkspace(`

The read itself, run at most once per page render.

### `// The workspace and the caller's member row`

One query each way, a join, not two: every Taskline call starts here.

### `if (ws === SANDBOX_SEGMENT) {`

The caller's own sandbox, named by a fixed segment instead of a slug.

### `.where(and(eq(tlWorkspace.kind, "sandbox")`

Found by its kind and its owner, so the segment never opens anyone else's. None is NOT_FOUND; one is returned with its settings parsed.

### `sandboxOwner: true,`

The owner leads everything in it and may always create projects. The admin's roles add nothing there.

### `if (user.isGuest) throw notFound("Workspace");`

A guest sees no team. Then the team by its slug, with the caller's member row when they are an active member: a deactivated member's row isn't joined.

### `isNull(tlMember.deactivatedAt)`

Deactivated members drop out here, so they get what a stranger gets.

### `.where(and(eq(tlWorkspace.kind, "team")`

A team, by its slug. No such team is NOT_FOUND.

### `const admin = adminLevel(user.permissions);`

The admin's roles, from the permissions the session resolved.

### `if (!member && !admin) throw notFound("Workspace");`

Neither on the team nor holding a `taskline:` permission: NOT_FOUND, the same answer as for a team that doesn't exist.

### `const settings = workspaceSettings.parse(`

The team's settings, parsed with their defaults.

### `sandboxOwner: false,`

A team is nobody's sandbox.

### `canCreateProject: admin === "manage"`

A `taskline:manage` holder always; a member when the team's settings let members create projects.

## src/server/taskline/access.ts#level
<!-- lines: all -->

### `What a level allows; an archived project only reads`

The doc comment: what each level opens, and why `manage` survives archiving.

### `const canAt =`

The level's rights as booleans, the shape the pages read (`can.edit`, `can.comment`…).

### `view: rank(level)`

Viewing needs `read` or more, archived or not.

### `comment: !archived`

Commenting, contributing and editing need the level and a project that isn't archived.

### `manage: rank(level) >= rank("manage"),`

Not tied to archiving: the lead reaches the settings to restore the project.

### `// Time is the person's own record`

Logging time needs only `contribute`: it records the person's work, not a change to the task.

### `/** The caller's level in a project`

The doc comment: the table in docs/guides/taskline.md, "Access", in code.

### `export function projectLevel(`

Only what it needs: the caller's place in the workspace, the project's visibility and the caller's role on it. A unit test can call it without a database.

### `const levels: Level[] = [];`

Every level the caller has, from every source.

### `if (access.sandboxOwner`

Their own sandbox, or `taskline:manage`: manage.

### `if (access.admin === "read")`

`taskline:read`: read.

### `if (projectRole) levels.push`

Their role on this project.

### `if (project.visibility === "team"`

A project the team can see: a team member edits it, a team viewer comments.

### `return highest(levels);`

The highest wins, and nothing at all is `none`.

## src/server/taskline/access.ts#task
<!-- lines: all -->

### `The caller's rights on one task of a project`

The doc comment: a contributor's `edit` is per task, so every task service checks the task, not the project.

### `export function taskAccess(`

The project's access and the task's reporter and assignee.

### `if (access.can.edit ||`

Already an editor, not a contributor, or not a member: nothing to add.

### `const me = access.member.id;`

The caller's member row, which a task's reporter and assignee point at.

### `if (task.reporterId !== me`

Neither reported by nor assigned to them: as it was.

### `return { ...access, can:`

Their own task: `edit` on, for this task only.

### `Refuses what the caller may see but not do`

The doc comment: a refusal is FORBIDDEN, never NOT_FOUND, since the caller can see the project.

### `export function assertCan(`

Every action but `view`, which the resolver already settled.

### `if (access.project.archivedAt) {`

An archived project refuses everything, with its own reason.

### `if (access.can[action]) return;`

Allowed.

### `const reason =`

The reason the page shows: a contributor's edit of someone else's task gets "not your task", the rest "read only". The second argument names the refusal for the log.

### `Archiving or restoring`

The one change an archived project accepts.

### `export function assertCanArchive(`

It needs `manage` alone.
<!-- taskline:end -->

## src/server/http/request-scope.ts#after
<!-- lines: all -->

### `Work for once the request has its answer`

The doc comment: one value per key, one `run` after the answer, async work handed to `waitUntil`, and nothing outside a request. The example is the one caller there is.

### `export const afterRequest`

The key, a function that makes the first value, and the work to run with it. It returns the value to add to, or undefined outside a request.

### `const scope = storage.getStore();`

The request's scope.

### `if (!scope) return undefined;`

No request: nothing would run the work, so nothing is kept.

### `let entry = scope.after.get(key);`

What an earlier call in this request kept for the key.

### `if (!entry) {`

The first call for the key in this request.

### `entry = { value: init()`

Its value is made once, and its `run` is the one that will run. A later call's `run` is ignored.

### `scope.after.set(key, entry);`

Kept in the scope; `runInRequestScope` runs each entry once the handler has answered.

### `return entry.value as T;`

The value every call for the key shares.

<!-- taskline:start -->
## src/server/taskline/rev.ts#bump
<!-- lines: all -->

### `unchanged, for bookkeeping updates`

The doc comment of the expression below.

### `const keepUpdatedAt =`

`updated_at = updated_at`: set to itself, so Drizzle's `$onUpdate` doesn't move it.

### `export async function bumpRev(`

Called in the transaction of every change to a project or its tasks. One update.

### `.set({ rev:`

The rev goes up by one in SQL, so two writes that bump it at once both count.

### `.where(eq(tlProject.id, projectId));`

The changed project's row.

### `noteProjectChange([projectId]);`

The project is noted for the push after the answer. Nothing is sent from inside the transaction.

## src/server/taskline/live.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only. The live connection's type, the work after the answer, the log, Ably's token and publish over its REST API, and `waitUntil`.

### `Live boards (decision 0383`

The doc comment: the rev, the note, one message after the commit, and the page that reads the rev again.

### `The message says nothing but that something changed`

Nothing in the message needs protecting: the page asks the server, which checks access. Without the key, pages poll.

### `The realtime key, from the environment loaded when it is read`

The doc comment: imported at the top, the server's environment would load in component tests, which reach this file through `rev.ts`.

### `const realtimeKey =`

The key, or undefined, read when needed.

### `export const LIVE_TOKEN_TTL_S`

A browser's token lasts an hour.

### `export const liveChannel`

One channel per project, named by its id.

### `/** A page's connection to its project's channel`

The doc comment: subscribe only, and null without the key.

### `export async function projectLive(`

The rev's answer carries it, so the page learns its channel and token from the read it already makes. Without the key: null, and the page polls.

### `const channel = liveChannel(projectId);`

The project's channel.

### `const token = mintAblyToken(`

A token signed with the key on the server, with one capability: subscribe to this channel. `now` is a parameter so a test can fix the time.

### `return { token, channel };`

What the page connects with.

### `per project, in the background`

The doc comment: a page that misses the message still has the slow poll.

### `const publishChanges =`

The work `afterRequest` runs: it doesn't make the answer wait, it hands the sending to `waitUntil`, which a server shutting down waits for.

### `async function publishEach(`

One message per changed project. The key is read again here; without it nothing is sent.

### `if (!key) return;`

No key: no live updates.

### `const each = [...projectIds].map(`

Every project at once.

### `try {`

A refused publish (Ably answered with anything but 201) is a warning.

### `} catch (error) {`

A failed one (the network) is a warning too: the poll still finds the change.

### `await Promise.all(each);`

Every send, settled: none throws, so none stops the others.

### `The projects whose`

The doc comment: what `bumpRev` calls, and what it does outside a request.

### `export function noteProjectChange(`

Several projects at once: the admin's team changes note every project they touch.

### `const changed = afterRequest(`

The request's set of changed projects, made on the first note, published after the answer.

### `for (const projectId of projectIds) changed?.add(projectId);`

Added to the set; outside a request, `changed` is undefined and nothing happens.

## src/features/taskline/hooks/use-project-freshness.ts#rev
<!-- lines: all -->

### `Keeps an open project page fresh`

The doc comment: when the rev is read again (a message, every minute while connected, every 10 s otherwise, on focus), and what happens when it moved.

### `export function useProjectFreshness(`

The user, the workspace, the project and the rev the page's data was read at, from the loader.

### `const queryClient = useQueryClient();`

The page's query client.

### `const [connected, setConnected]`

Whether the live channel is connected: it decides how often the rev is polled.

### `// useQuery: the rev poll`

Why a plain `useQuery` here: a poll after the first load, which the loader already made. The standard asks for the reason in this comment.

### `const { data } = useQuery(`

The rev's query, its interval from `connected`.

### `// The poll, the channel, the tab's focus`

Several causes can find one move; the core hook paces them.

### `useRevRefresh(`

The core's hook ("Pacing"): the rev answered, what to do when it moved, and the rev shown.

### `data?.rev,`

Undefined until the first poll answers.

### `queryClient.invalidateQueries({`

Everything of the project is read again.

### `queryKey: tasklineKeys.project(`

Every query under the project's key: the board, the lists, the task page.

### `// The rev itself was just read`

Except the rev's own query.

### `predicate:`

Its key ends in `"rev"`.

### `shownRev,`

The rev the loader's data was read at: a poll that answers the same rev refreshes nothing.

### `// A burst of`

A bulk edit or an import sends many messages in a moment.

### `const askAgain = usePacedRefresh(`

Each message asks for the rev, paced: at once, then once more when the burst stops.

### `queryClient.refetchQueries(`

Only the rev's query, by its exact key.
<!-- taskline:end -->

## src/server/seo/sitemap.ts#sources
<!-- lines: all -->

### `One indexable page: its de-localized path`

The doc comment of the entry type.

### `export type SitemapEntry`

The path without its language prefix (`/work`, not `/ne/work`), when the page last changed, if anyone knows, and the languages its text is in, when not every one.

### `/** Features with public pages`

The doc comment: `pnpm new:feature --public` adds the new feature's source here.

### `const SITEMAP_SOURCES`

Each source reads its own published rows from the database. A product's line ends with its layer's marker.

### `// @new-feature:sitemap`

The generator's slot: it writes the new line above this one.

## src/server/seo/sitemap.ts#xml
<!-- lines: all -->

### `sitemaps.org XML with one`

The doc comment: one `<url>` per page per locale, each listing every language version, as Google documents for localized pages.

### `export function sitemapXml(`

Pure: entries in, text out. The route reads the entries; a test calls this with its own.

### `const urls = entries.flatMap(`

Each entry gives several `<url>` elements, flattened into one list.

### `const written = entry.written ?? locales;`

The languages the page is written in: every one unless the entry says otherwise.

### `const alternates =`

The entry's alternates, the same for each of its languages. None for a page in one language: its other address serves the same text, so it is no version of its own.

### `...written.map(`

Every written language's absolute address (`localizedUrl` adds the prefix and the site's origin).

### `["x-default"`

`x-default`: the base language's address, for a reader whose language the site doesn't have.

### `.map(([lang, href])`

Each as an `<xhtml:link rel="alternate">`, its address escaped for XML (`escapeXml`, above the region).

### `.join("");`

One string.

### `const lastmod = entry.lastmod`

The last change as an ISO time, or nothing.

### `return written.map(`

One `<url>` per written language: its own address, the last change and every alternate.

### `return [`

The document: the XML declaration, the `urlset` with the sitemap and XHTML namespaces, the URLs, and a final newline.

<!-- portfolio:start -->
## src/server/seo/sitemap.ts#portfolio
<!-- lines: all -->

### `// The portfolio: its pages`

What the portfolio adds and how each page's last change is decided.

### `const portfolio = await listSitemap(db);`

Every published slug with its last change, and the profile's, in one call (three queries at once).

### `const profile = portfolio.profile`

The profile's last change, or undefined.

### `const newest =`

The latest of some rows' times and any other dates; nothing at all is undefined.

### `(latest, date) =>`

A missing date is skipped.

### `// The home page shows`

The home page's entry, first in the list, gets the latest of everything it shows.

### `entries[0] =`

It replaces the bare `/` the core put first.

### `entries.push(`

The other pages.

### `{ path: "/work"`

The work index, by its newest project; then each project by its own change.

### `{ path: "/about"`

The about page shows the profile.

### `{ path: "/journal"`

The journal by its newest post; then each post.

### `{ path: "/contact"`

The contact page shows the profile's details.

## src/server/portfolio/public.ts#reader
<!-- lines: all -->

### `The public pages' reads (decision 0176)`

The doc comment: published content only, in the page's language, one call per page; drafts only in a preview; and no server cache, since a cache cleared on a write would be cleared on one server only.

### `/** What a read is for`

The doc comment of the read's options.

### `export type Reader`

The page's language, and whether drafts may show.

### `const RECENT_POSTS = 3;`

How many posts the home page shows.

### `/** Published rows show to everyone`

The doc comment of the one rule below.

### `const visible =`

A published row always; any row in a preview.

## src/server/portfolio/public.ts#project
<!-- lines: all -->

### `A case study by slug`

The doc comment: the case study, its place, and the next one; a draft only in a preview, placed after the published ones.

### `export async function getProject(`

The database and the image store, the slug, and the reader. `drafts` is false unless the function granted it.

### `const [row] = await db.select()`

The project by its slug, whatever its status.

### `if (!row || !visible(row, drafts)) return null;`

Missing, or a draft outside a preview: the same null.

### `const published = await publishedProjects(db);`

The published projects in display order.

### `const ordered =`

A previewed draft goes after them, so its place reads "n + 1 of n + 1".

### `const position =`

Where this project stands.

### `const nextRow =`

The next one, wrapping to the first.

### `const assets = await mediaAssets(`

Every picture the page needs, in one read: the cover, the next one's cover, the gallery.

### `const asset =`

A picture by id, or null.

### `const base = summary(`

This project's summary and the next one's, in the page's language.

### `const content = resolveLocalized(`

The links and the body in the page's language, English where Nepali is missing ("Two languages").

### `return {`

The page's whole content.

### `...base,`

The summary's fields.

### `links: content.links,`

The localized links and body.

### `gallery: row.gallery`

The gallery's pictures, in the editor's order, skipping any that no longer exist.

### `index: position + 1,`

Its place and the total.

### `// Not itself`

A draft previewed when nothing is published would link to itself, and without the preview that address is a 404.

### `draft: row.status`

The page marks a draft.

## src/functions/portfolio-public.ts#preview
<!-- lines: all -->

### `The portfolio's public reads and its contact form`

The doc comment: no permission for the reads, a preview only for a signed-in holder of `portfolio:read`, and the language as an input, so a client-side navigation reads the next page's language.

### `const locale = z.enum(locales);`

The languages the site has; any other is a validation error.

### `const pageInput`

A page's input: the language. A strict object, as every input.

### `const detailInput`

A case study's or an article's: the slug's schema, the language and the optional preview flag.

### `/** Drafts show only`

The doc comment of the check below.

### `const canPreview =`

Asked whether the preview flag may stand.

### `if (!preview) return false;`

No preview asked: no session read.

### `const session = await getServerSession();`

The session, read on the server (memoized for the request).

### `return session !== null`

Signed in and holding `portfolio:read`. Anyone else gets the public page, without drafts.
<!-- portfolio:end -->

<!-- apps:start -->
## src/server/apps/notes/service.ts#share
<!-- lines: all -->

### `/** A token nobody can guess`

The doc comment: 18 random bytes from the platform's secure generator.

### `const newShareToken =`

Encoded base64url: 24 characters, safe in an address.

### `/** Makes the note readable`

The doc comment: accounts only, and the token comes back.

### `export async function shareNote(`

The caller from the services, the note's id from the input.

### `if (user.isGuest)`

A guest is refused before anything is read.

### `return inTransaction(`

The read and the write in one transaction.

### `const current = await repo.getNote(`

The caller's note, by owner and id: someone else's is NOT_FOUND.

### `if (!current) throw notFound("Note");`

Missing, or not theirs.

### `if (current.shareToken) return`

Already shared: the same link. Sharing twice changes nothing.

### `const row = await repo.setShareToken(`

A new token, written with the owner in the condition.

### `if (!row?.shareToken)`

Deleted in the meantime: NOT_FOUND.

### `return { token: row.shareToken };`

The page builds the link from it.
<!-- apps:end -->

<!-- kharcha:start -->
## src/server/kharcha/access.ts#group
<!-- lines: all -->

### `export type GroupAccess = {`

What every service of a group gets back: the group, the caller's member row, whether they are still in it, and what they may do.

### `group: KhGroupRow;`

The group's row and the caller's place in it, as one join read them.

### `False once they left`

A member who left keeps their row with `leftAt` set: the history up to then stays theirs to read.

### `can: GroupCan;`

Two rights, which the page reads too, to hide what the server would refuse.

### `const groupAccess =`

The rights from the two rows.

### `const current = member.leftAt === null;`

Still in the group.

### `return {`

The rows as they are, and the rights.

### `can: { edit: current`

`edit` for a current member of a group that isn't archived; `manage` for a current member who owns it.

### `The group, with the caller's place in it.`

The resolver every group's service runs first.

### `export async function resolveGroup(`

The group's id from the input, and the name a refusal uses ("Expense" when it is reached through one).

### `const [row] = await db`

One query: the group with the caller's member row.

### `.innerJoin(khGroupMember`

An inner join on the caller's person: a group they never belonged to gives no row.

### `if (!row) throw notFound(what);`

No such group, or not theirs: NOT_FOUND, the same either way, so a stranger learns nothing.

### `return groupAccess(`

The rights, from the rows.

### `Why a member can't change the group now`

The FORBIDDEN that names why, for the page to show.

### `const groupRefusal =`

Which of the two it is depends on `current`.

### `Kharcha group archived`

Still a member: the group is archived.

### `Kharcha former member`

No longer a member: they left, or were removed.

### `Refuses what the caller may see but not do in a group`

The doc comment: what each right covers.

### `export function assertGroupCan(`

The access, and the right an action needs.

### `if (!access.current) throw groupRefusal`

A former member changes nothing, whatever the action.

### `if (action === "manage") {`

Owner's actions: removing someone, archiving and restoring.

### `if (!access.can.manage) {`

Not the owner: refused with its own reason.

### `return;`

The owner may.

### `if (!access.can.edit) throw`

Anything else needs `edit`: refused in an archived group.

## src/server/kharcha/access.ts#payer
<!-- lines: all -->

### `What someone may do to an expense or a payment they can see.`

Three rights, from whether they may change it at all and whether it is in the trash.

### `const sourceCan =`

The same rule for an expense and a payment.

### `edit: editable`

Edit and trash: allowed, and not already in the trash.

### `restore: editable`

Restore: allowed, and in the trash.

### `setting (Task 36, decision 0445) keeps`

`held` is the third answer: the caller sees the row, and the setting keeps them from changing it.

### `type SourceAccess =`

The group, if any, the rights, and `held`.

### `Whether the group's "only the payer or the owner" setting applies`

The doc comment: on, and the caller isn't the owner.

### `const payerOnlyFor =`

The group's settings and the caller's role, both already in the access: no query.

### `The caller's access to a group's expense`

An expense reached through its group.

### `export async function groupExpenseAccess(`

The caller, the expense and the group's access the resolver already found.

### `let held = false;`

Not held unless the setting says so.

### `if (group.can.edit && payerOnlyFor(group)) {`

Only when the caller could edit at all and the setting applies: one query, and none otherwise.

### `const [paid] = await db`

Is the caller among the expense's payers?

### `held = !paid;`

Not a payer: held.

### `return { expense, group, held`

The rights: edit, trash and restore only for a caller who may edit the group and isn't held.

### `The caller's access to a group's payment`

The same for a payment, without a query: its two people are on its row.

### `export function groupPaymentAccess(`

The caller, the payment and the group's access.

### `const held =`

Held when the setting applies and the caller neither made nor received it.

### `return { payment, group, held`

The same three rights.

## src/server/kharcha/rev.ts#bump
<!-- lines: all -->

### `of each of these people who has an account`

The rev is per person: a page shows one person's money, so a change bumps everyone it touches.

### `export async function bumpRevs(`

The change's transaction, and the people it touched.

### `const ids = [...new Set(personIds)];`

Each person once, however many of the change's rows name them.

### `if (ids.length === 0) return;`

Nobody touched: no query.

### `// Row locks in one order`

The profiles are locked first, ordered by user id: two changes touching the same people lock them in the same order and wait for each other instead of deadlocking.

### `.for("update");`

The lock; then the bump itself.

### `.update(khProfile)`

One update for all of them.

### `.set({ rev:`

The rev goes up by one. `updated_at` is set to itself: the rev is bookkeeping, not an edit of the profile.

### `.where(inArray(khProfile.personId, ids));`

People without an account have no profile row, so nothing is bumped for them.
<!-- kharcha:end -->
