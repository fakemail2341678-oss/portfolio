# Across every feature: permissions and the audit log

Notes for the module "Across every feature", its lessons on permissions: the catalog, how a user's permissions are resolved, the route's check, the own-records scope and the audit log. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/features/rbac/lib/permissions.ts#catalog
<!-- lines: all -->

### `export const PERMISSION_CATALOG`

Every resource and its actions, in code: a permission can't be granted that no code knows. The admin's matrix shows a row for each.

### `/** update-own and delete-own`

The own-records pair ("Only your own records").

### `"test-crud": [`

Test CRUD's actions. `publish` is apart from `update`: editing a draft and putting it on the public site are different powers.

## src/features/rbac/lib/permissions.ts#types
<!-- lines: all -->

### `type Catalog`

The catalog's type, its arrays read as tuples of literal strings (`as const`).

### `export type Resource`

`"test-crud" | "users" | …`, every key.

### `export type Permission`

A mapped type that joins each resource with each of its actions: the union of every `<resource>:<action>`. A guard, a label or a grant with any other string is a type error.

### `export const RESOURCES`

The resources in catalog order, for the matrix's groups.

### `/** Every permission`

Every permission in catalog order: the matrix's rows, and everything an admin holds.

### `export const ALL_PERMISSIONS`

Built from the catalog, so it can't miss one.

### `const KNOWN`

A set, for the check below.

### `export const isPermission`

A type guard for strings that come from the database: a grant of a permission removed from the catalog is dropped wherever this filters.

### `export const permissionsOf`

One resource's permissions, for its group in the matrix.

## src/server/rbac/repository.ts#resolve
<!-- lines: all -->

### `may do, resolved from the database on every request`

What a session carries. Admins hold everything, the rest hold the baseline role plus their own; banned users and guests hold nothing.

### `export async function permissionsForUser`

Called by the session's resolver once per request, with the user's row.

### `if (subject.banned`

Nothing, without a query: a banned user's session still exists until it is revoked, and must be able to do nothing.

### `if (subject.role === "admin")`

The superuser flag: every permission, without a query.

### `const rows = await db`

One query for everyone else.

### `.selectDistinct(`

The permissions only, each once, however many roles grant it.

### `.from(rolePermission)`

The grants: one row per role and permission.

### `.innerJoin(role`

Joined to the role, for its key.

### /^\s*\.where\($/

The roles that apply to this user.

### /^\s*or\($/

Either of two.

### `eq(role.key, "user")`

The baseline role, which applies to every signed-in user.

### `inArray(`

Or a role assigned to this user.

### `rolePermission.roleId,`

The grant's role…

### `db.select({ id: userRole.roleId })`

…among the user's roles: a subquery, so it stays one round trip.

### `const granted`

A set of what the rows granted.

### `// Catalog order`

Filtering the catalog by the set keeps its order (stable lists) and drops any string the catalog no longer has.

## src/features/rbac/lib/route-guard.ts
<!-- lines: all -->

### `import { AppError }`

The route throws the same error a server function would.

### `import type { Session }`

The session the root route loaded, with its permissions.

### `import { hasAll }`

The shared check of a set of permissions (`src/lib/session.ts`).

### `import { setErrorStatus }`

Sets the response's status during server rendering, so a forbidden page is a real 403, not a 200 that says "forbidden".

### `import type { Permission }`

Only catalog permissions may be named.

### `A route's permission gate`

Called from `beforeLoad`, before the loader reads anything. It lives apart from `<Can>` because the status helper may be imported only by route modules.

### `"users:read"`

How a route uses it.

### `export async function assertRoutePermission`

Every permission listed is needed.

### `if (session && hasAll(`

Signed in and holding them all: the route renders.

### `Missing permission: ${required`

Otherwise FORBIDDEN for a user, UNAUTHORIZED for nobody. The status is set, then the error is thrown: the router renders the route's error page with it, in the user's language.

### `The same gate for a page any one of`

For a page either permission of a scope opens: the edit page of an own-records feature. Its loader refuses someone else's record.

### `"test-crud:update-own"),`

How Test CRUD's edit route uses it.

### `export async function assertRouteAnyPermission`

At least one permission must be given: the type is a non-empty tuple.

### `if (session && anyOf.some(`

Any one of them opens the page.

### `one of ${anyOf`

The same refusal, naming the choices.

## src/lib/crud/access.ts
<!-- lines: all -->

### `// biome-ignore`

Shared code may not import a feature, but a type is erased at build, which the standard allows; the lint rule can't tell a type from a value, so it is told here, with the reason.

### `import type { Permission }`

The catalog's union: a scope can name only real permissions.

### `The own-records scope (decision 0444)`

One constant per feature, read on both sides, so the server's rule and the UI's offers can't disagree.

### `export const TEST_CRUD_SCOPES`

What a feature's constant looks like: an `all` and an `own` permission for each of its two writes.

### `export type OwnScope`

One write's pair.

### `/** A feature's two scoped writes`

Editing and deleting: creating has no owner yet, and reading isn't scoped.

### `/** What the caller may do to one record`

The two flags a row carries to the browser.

### `/** A record's flags from its row`

A function the service makes for the caller and hands to its repository, which calls it on every row it sends.

### `allows the write on a record`

The rule, in one expression both sides call.

### `export const allowsRecord`

The permissions held, the scope, who is asking, and who made the record.

### /^\): boolean =>$/

A yes or a no.

### `granted.includes(scope.all) || (createdBy`

The whole permission, or the `own` one on a record this user made. A record whose creator's account is gone (`null`) belongs to no one.

### `allows the write on some records`

Whether to offer the page or the action at all.

### `export const allowsSome`

Either permission is enough to offer it.

### `granted.includes(scope.all) || granted.includes(scope.own)`

Which records it then applies to is the row's flags' business.

## src/server/rbac/own.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only"`

Server code: the build fails if the browser's code imports it.

### `import type { Actor }`

The caller, as every service gets it from `withServices`.

### `import { allowsRecord`

The shared rule and the scope's types.

### `import { ruleError }`

A refusal with a message for the user.

### `import { m }`

The messages, in the request's language.

### `import { log }`

The server's log.

### `The own-records scope on the server`

The guard lets in either permission; the service decides which records, and says on each row what the caller may do.

### `type Who =`

What the rule needs of an actor, so a test can pass a plain object.

### `const allows = (actor`

An admin may do anything; anyone else, what the shared rule says.

### `actor.isAdmin || allowsRecord(`

The admin flag first: it isn't a permission, so the shared rule can't see it.

### `/** The flags of each record`

For a list or a detail: the repository spreads them into every row it sends.

### `export const recordAccess =`

Made once per call…

### `(actor: Who, scopes: RecordScopes)`

…from the caller and the feature's scopes…

### `(record) => ({`

…then called per row, with the row's creator.

### `canEdit:`

Whether the row's Edit action and link are offered.

### `canDelete:`

Whether the row may be selected for deletion.

### `Refuses (FORBIDDEN`

The check before a write. With the whole permission nothing is read; with only `own`, every record must be the caller's. Ids that match nothing are left to the write itself, which answers NOT_FOUND.

### `export async function assertOwnRecords(`

The caller, the write's scope, and a function that reads the records' creators, called only if needed.

### `): Promise<void> {`

It returns nothing, or refuses.

### `if (actor.isAdmin || actor.permissions.includes(scope.all)) return;`

The whole permission: every record is allowed, and `creators` is never called.

### `const notOwn =`

With the `own` permission, the records that aren't the caller's are counted; without it, `null`: the caller holds neither (the guard should have refused).

### `if (notOwn === 0) return;`

Every record is the caller's.

### `log("warn", "authz.denied"`

A refusal leaves the same log line `requirePermission` writes, with how many records weren't theirs.

### `throw ruleError("FORBIDDEN"`

FORBIDDEN, with a message the list shows as a toast. Inside the transaction, so nothing of the write is kept.

## src/server/audit/record.ts#record
<!-- lines: all -->

### `/** Writes the rows`

Called by `withAudit` with the entries the change reported, on the change's transaction.

### `export async function recordAudit(`

The connection, the actor (who, through which request, from where) and one entry or several.

### `): Promise<string[]>`

The new rows' ids, for the tests.

### `const list =`

One entry or a list, as a list.

### `if (list.length === 0)`

A change that reported nothing writes nothing.

### `// The email is kept`

The actor's address is copied onto the row: deleting the account later leaves the log readable.

### `const requestId =`

The request's id, unless the caller passed one: the link from an error page or a log line to what the request changed.

### `const rows = await db`

One insert for every entry.

### `.insert(auditEvent)`

The log's table.

### `.values(`

A row per entry.

### `list.map((entry)`

Each entry with the actor's fields.

### `actorId:`

The actor's id, or null when the account is already gone.

### `actorLabel:`

The address at the time, or the id.

### `impersonatorId:`

The admin behind an impersonated session, so a change made "as" someone names who really made it.

### `action: entry.action`

What happened, from the catalog of actions (`AUDIT_ACTIONS`), each with its label.

### `targetType:`

What it happened to: its type, its id, and its name at the time.

### `before: entry.before`

The fields before the change (an edit's, from `changes`), never a secret.

### `after: entry.after`

And after.

### /^\s*requestId,$/

The request's id.

### `ip: actor.ip`

The client's address, read as rate limits read it.

### `userAgent:`

The browser, kept only for a user's own security changes.

### `.returning({ id`

The new ids.

### `return rows.map`

As a list of strings.

## src/server/audit/record.ts#changes
<!-- lines: all -->

### `The summary of an edit`

What an edit's row records: only the fields that changed.

### `Long fields`

A body or a list of image ids counts as a change, but copying it into every row would grow the log for nothing.

### `export function changes<`

`K` is the names of the fields compared, so a typo in a key is a type error.

### `before: Readonly<`

The record before the edit…

### `after: Readonly<`

…and after.

### `keys: ReadonlyArray<K>,`

The fields compared.

### `recorded: ReadonlyArray<K> = keys`

The fields copied into the row; by default all of them.

### `): { before: AuditValues`

The two summaries, or null.

### `const changed =`

A field changed when its value, written as JSON, differs: lists and objects compare by value.

### `if (changed.length === 0)`

Nothing changed: no row.

### `const shown =`

Of the changed fields, the ones to copy.

### `return {`

The summary.

### `before: Object.fromEntries`

Each shown field's old value…

### `after: Object.fromEntries`

…and its new one.
