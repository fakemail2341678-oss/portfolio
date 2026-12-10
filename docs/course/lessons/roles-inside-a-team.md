# Roles inside a team

In a team's product, what someone may do depends on where they stand: on the team, on a project, in the admin's roles. Every call of such a product starts by working that out, before it reads or writes anything else, and a page calls several functions that each ask the same question. This lesson reads the core's tool for asking it once per page, then a product's whole answer: levels, the highest one winning, and two kinds of refusal.

## Once per request, and only for reads

A page's render calls its server functions in one request. When each of them resolves the same thing (the session, a workspace), the request can keep the first answer:

<!-- code: src/server/http/request-scope.ts#memo -->

`requestMemo` keeps the promise, not the value, so two calls made at the same moment share one query. `readMemo` keeps it only in a request that writes nothing: a write's request (a POST) resolves afresh every time, inside its own transaction, so a decision to write never rests on what was read before the write began.

```quiz memo-in-a-write
A server function called with POST runs `readMemo("workspace:…", read)` twice in its handler. How many times does `read` run?
- [ ] Once: the second call gets the first promise
- [x] Twice: in a request that isn't GET or HEAD, `readMemo` computes every time
- [ ] None: outside a GET, `readMemo` returns undefined

Only GET and HEAD requests share a read through `readMemo`. A write reads afresh, where its transaction can see what it is about to change.
```

```quiz memo-failure
A memoized read fails in the middle of a page's render. What does the next call for the same key in that request get?
- [ ] The same failure, from the memo
- [x] A new try: a failed promise is dropped from the memo
- [ ] Undefined, until the next request

`promise.catch(() => scope.memo.delete(key))` removes a failure as it happens, so a later call computes again. A refusal is never kept for the rest of the request.
```

<!-- taskline:start -->
## Taskline: one resolver, levels from least to most

Taskline's access (decision 0204) is one module that every service calls first. A caller's power in a project is a level:

<!-- code: src/server/taskline/access.ts#levels -->

## The workspace, or "not found"

The workspace comes first, with the caller's member row in the same query (on a far database every query is a round trip). What the caller may not see is NOT_FOUND:

<!-- code: src/server/taskline/access.ts#workspace -->

```quiz guest-team
Click the line that keeps a guest out of every team workspace.
<!-- code: src/server/taskline/access.ts#workspace -->
answer: `if (user.isGuest) throw notFound("Workspace");`

A guest has a sandbox and nothing else. The answer is NOT_FOUND, as for anyone who may not see the team: whether a team by that name exists stays unsaid.
```

## The highest level wins

A project's level is the highest the caller has from any source: their place in the sandbox, an admin permission, their role on the project, and their team role on a project the team can see. No source lowers another:

<!-- code: src/server/taskline/access.ts#level -->

```quiz highest-wins
A team member (team role `member`) is a project's `viewer`, and the project is visible to the team. What may they do in it?
- [ ] Comment only: the project role is the more specific
- [x] Edit: the team role gives `edit` on a team-visible project, and the highest level wins
- [ ] Nothing: two roles that disagree cancel out

`projectLevel` pushes every level the caller has (`comment` from the project role, `edit` from the team role) and `highest` picks the most. `tests/unit/taskline-access-properties.test.ts` checks over generated callers that no grant ever lowers a level.
```

## A task of one's own, and two refusals

A contributor edits the tasks they reported or are assigned, and only those. What the caller can see but not do is FORBIDDEN, with the reason the page shows:

<!-- code: src/server/taskline/access.ts#task -->

```quiz archived
A project's lead opens an archived project and tries to rename a task. What happens?
- [ ] It works: the lead has `manage`, and `manage` stays true when archived
- [x] FORBIDDEN, "This project is archived": `assertCan` refuses every action on an archived project
- [ ] NOT_FOUND: an archived project is hidden

An archived project reads only, for everyone. `can.manage` stays true so the lead reaches the settings, but only `assertCanArchive` (restoring it) accepts it there.
```

## Every caller against every operation

`tests/server/taskline-access.test.ts` runs every Taskline operation (its `OPERATIONS`) as each kind of caller (a lead, a member, a viewer, a contributor, a deactivated member, an account off the team, a guest, a holder of `taskline:read` and one of `taskline:manage`) against a team-visible project, a private one and a guest's sandbox, and checks what each gets: a result, NOT_FOUND or FORBIDDEN. A new service function adds its operation there ("Products resolve access first", CLAUDE.md).
<!-- taskline:end -->

<!-- kharcha:start -->
## Kharcha: a group, its owner, and who left

Kharcha's groups have two roles, owner and member, and two states a member's place can be in: current, or gone (they left or were removed), when they still read the group's history up to that day and change nothing. One resolver answers whether the caller may see the group, and with what rights (decision 0277):

<!-- code: src/server/kharcha/access.ts#group -->

What the caller can't see is NOT_FOUND; what they can see but not do is FORBIDDEN, with the reason the page shows. The same two refusals as Taskline's, from a resolver of Kharcha's own shape: one join for the group and the caller's member row, and rights worked out from them.

```quiz group-owner-only
Click the line that keeps a member who isn't the owner from archiving the group.
<!-- code: src/server/kharcha/access.ts#group -->
answer: `can: { edit: current && group.archivedAt === null, manage: current && member.role === "owner" },`

Archiving is `manage`, and `manage` is true only for a current member whose role is `owner`. `assertGroupCan(access, "manage")` then refuses everyone else with "Only the group's owner can do that".
```

```quiz former-member-edit
A member left a group last week. They open the group and try to rename it. What do they get?
- [ ] NOT_FOUND: a former member can't see the group
- [x] FORBIDDEN, "You're no longer in this group": they still see it, but `assertGroupCan` refuses a member who isn't current
- [ ] It works: renaming isn't `manage`

`resolveGroup` finds them through their member row, which stays with `leftAt` set. `assertGroupCan` checks `current` first and throws `groupRefusal`, whose reason is the left-group message.
```

## Kharcha: only the payer or the owner

A group's owner can turn on a setting (decision 0445): an expense then changes only by whoever paid it, a payment only by whoever made or received it, and the owner changes everything. The others still see it, comment and react:

<!-- code: src/server/kharcha/access.ts#payer -->

A setting that holds the caller back is a third outcome beside "can" and "can't see": `held`, so the refusal says why and the thread stays open.

```quiz payer-only
In a group with "only the payer or the owner" on, a member who isn't the owner tries to delete an expense another member paid. What happens?
- [ ] It works: deleting needs only a current member
- [x] FORBIDDEN, with the payer-only reason: the expense is `held` for them, while they can still see it and comment
- [ ] NOT_FOUND: the expense is hidden from everyone but its payer

`groupExpenseAccess` looks for the caller among the payers, finds nobody, and sets `held`. `can.delete` is then false, and `assertSourceCan` throws the payer-only refusal.
```

`tests/server/kharcha-access.test.ts` runs every Kharcha operation as each kind of caller (the owner, a member, a former member, a friend, a stranger, a guest, an admin), with the payer-only setting off and on; `tests/unit/kharcha-access-properties.test.ts` checks the rules over generated groups.
<!-- kharcha:end -->

## Checked by tests

`tests/server/request-scope.test.ts` checks the memo: it computes once per request and shares the promise, never shares a value between requests, computes again after a failure, and just computes outside a request.
