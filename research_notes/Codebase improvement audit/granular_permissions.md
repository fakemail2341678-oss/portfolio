# Granular permissions (CRUD and beyond) for every resource

Scope: read-only audit of C:/portfolio-ak at commit 6193c10 (2026-12-09), plus Better Auth and OWASP docs. Repo citations are file paths (local, no URL); web citations are links.

## 1. What resources and actions exist today, and are admin CRUDs split?

### Takeaway
The repo already has a granular, code-defined catalog (`"<resource>:<action>"`), runtime custom roles and a permission matrix. Only Test CRUD (the reference) and anything made by `pnpm new:feature` have a full read/create/update/delete split. Portfolio, media, messages and the four products use coarse verbs (`write`, `manage`, `configure`, `curate`) that each cover 5 to 24 server functions.

### Cited Findings
- The catalog is `PERMISSION_CATALOG` in `src/features/rbac/lib/permissions.ts`. The `Permission` type is the template-literal union of its entries. `isPermission` filters unknown strings. — repo: `src/features/rbac/lib/permissions.ts`
- The guide says a permission is "Code, not data", and "Removing a permission from the catalog makes stored grants of it inert: resolution filters unknown strings out." — repo: `docs/guides/rbac.md`
- `requirePermission(...required: [Permission, ...Permission[]])` already accepts several permissions (AND, through `hasAll`). — repo: `src/middleware/auth.ts:71`
- 194 `requirePermission(...)` call sites in `src/functions/**`, counted by grep. — repo: `src/functions`

| Resource | Actions today | Functions per action (grep count) | What one action covers | Missing / candidate splits |
| --- | --- | --- | --- | --- |
| `test-crud` | read, create, update, publish, delete | 5 / 1 / 1 / 1 / 1 | `delete` also covers bulk delete (`bulkIdsSchema`) | none for CRUD; optional `export`, `:own` scope |
| `users` | read, invite, update, ban | 2 / 2 / 2 / 2 | `update` = edit roles; `ban` also covers sign-out-everywhere | no admin-side `delete` (only self-deletion exists); `users:assign-roles` vs profile edit are one verb |
| `roles` | read, manage | 1 / 5 | `manage` = create, rename, delete a role **and** edit the matrix | create / update / delete / `grant` split possible, but the escalation rules already bound it |
| `attachments` | upload | 4 | upload only | read/delete live with the owning entity |
| `audit` | read | 1 | read plus CSV, which is built client-side from the loaded rows (`csv:` in `src/features/audit/columns.tsx`) | `export` (today export = read) |
| `portfolio` | read, write, publish | 12 / 24 / 2 | `write` covers create/update/delete/reorder of experience, skills, process steps, testimonials, profile, projects and posts (24 functions in `src/functions/portfolio.ts` and `portfolio-sections.ts`) | create / update / delete (and per-entity resources such as `portfolio-posts`) |
| `messages` | read, manage | 1 / 2 | `manage` = archive, unarchive, delete | `delete` apart from archive |
| `media` | read, write | 1 / 2 | `write` = upload, describe, delete | `delete` apart from upload |
| `apps` | read | 1 | usage counts only | none |
| `links` | moderate | 3 | block, unblock, delete | `delete` apart from block |
| `taskline` | read, manage, configure, time | 10 / 18 / 22 / 7 | `configure` = automations, fields, workflows, labels, templates, workspace settings (22 functions); `time` = list, edit, delete entries and lock the timesheet | `configure` per area; `time:read` vs `time:edit` vs `time:lock` |
| `marquee` | read, curate, moderate, configure | 11 / 9 / 3 / 12 | `configure` = settings, playback, ads, sources CRUD, cache purge, player lab | sources CRUD vs settings vs ads |
| `chaal` | read, configure, moderate, curate | 6 / 6 / 3 / 6 | product-admin switches, limits, lab | — |
| `kharcha` | read, configure | 3 / 2 | counts only, "never anyone's expenses" | — |

- The generator gives every new feature the four CRUD verbs: `const ACTIONS = ["read", "create", "update", "delete"]` is inserted into the catalog, labels and messages, and `create/update/delete` audit actions. The templates guard list/get with `:read`, create with `:create`, update with `:update`, delete with `:delete`. — repo: `scripts/new-feature.ts:281-296`, `scripts/templates/feature/src/functions/__name__.ts.tpl`
- `<RecordLink>`'s doc comment uses `permission="projects:update"`, a permission that is not in the catalog. It is only an example in a comment. — repo: `src/components/crud/record-link.tsx:21`

### Inferences
- "Make CRUD granular" is already done for the template path. The real gap is the older, hand-built sections (portfolio: 24 functions behind `portfolio:write`) and the coarse "kitchen-sink" verbs in product admins (`taskline:configure` 22, `marquee:configure` 12).
- Nothing in the code needs `export` or `bulk-delete` as separate permissions today. Bulk delete runs through the same `delete` function and the same per-row rules. CSV export is client-side over rows the user can already read. Adding them would be ceremony unless a real role (for example "analyst may export, not delete") exists. OWASP's least-privilege advice favours a split only where a real user type needs it ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)).

### Gaps
- I did not count `assertRoutePermission` and `<Can>` sites per resource to the last function. Counts above come from grep of literal strings. Calls built dynamically (for example from `sections.ts`) are not counted.

## 2. Role editor UI or fixed roles? How are roles stored?

### Takeaway
There is a full role editor: custom roles in app tables (`role`, `role_permission`, `user_role`), a permission matrix at `/admin/roles/permissions`, and role assignment on `/admin/users`. Better Auth keeps only the `user.role = "admin"` superuser flag. Better Auth's own access-control plugin was rejected on purpose (decision 0094) because its admin-plugin roles are static code. That reasoning still holds in the current and v1.8-beta docs.

### Cited Findings
- Tables: `role` (system `admin`, `user` plus custom roles), `role_permission` (role id plus permission string, PK on both), `user_role` (custom roles only). — repo: `src/server/db/schema/rbac.ts`
- Pages: `/admin/roles` (create/rename/delete, `roles:manage`), `/admin/roles/permissions` (matrix, optimistic save with rollback, decision 0097), `/admin/users` (assign roles, `users:update`). — repo: `docs/guides/rbac.md` "Pages"; `docs/decisions/01-core.md` 0097
- Permissions are resolved from the database on every request (`getServerSession` then `permissionsForUser`). Admins need no query, banned users get none, guests hold none. — repo: `docs/guides/rbac.md`; decision 0095, 0185
- Decision 0094: "Better Auth's admin-plugin roles are defined statically in code. Its database-stored roles ('dynamic access control') belong to the organization plugin and are scoped to organizations… Admins have to be able to create roles and tick permissions at runtime, so roles are app data." — repo: `docs/decisions/01-core.md` 0094
- Decision 0135 keeps `user.role === "admin"` as the one superuser flag (Better Auth reads it for sign-in checks, impersonation and `adminRoles`). — repo: `docs/decisions/01-core.md` 0135
- The auth config uses `admin({ defaultRole: "user", adminRoles: ["admin"] })` and `anonymous(...)`. There is no `ac`/`roles` option and no organization plugin. `better-auth` is `^1.7.29`. — repo: `src/server/auth/auth.ts:409,448`; `package.json:111`
- Better Auth's `/api/auth/admin/*` endpoints are disabled over HTTP (0112). A Better Auth upgrade that adds an admin endpoint fails `auth-disabled-paths.test.ts`. — repo: `docs/guides/rbac.md` "Pitfalls"
- The Better Auth admin plugin's access control: `createAccessControl(statement)`, `ac.newRole({...})`, roles passed as `admin({ ac, roles: {...} })`. Checks use `auth.api.userHasPermission` (server) and the synchronous `authClient.admin.checkRolePermission`. Multiple roles per user "are stored as string separated by comma". — [Better Auth admin plugin](https://www.better-auth.com/docs/plugins/admin)
- The v1.8 beta admin docs still define roles only in code ("Custom roles … must be defined in custom access control"). Default statements: `user`: create, list, set-role, ban, impersonate, impersonate-admins, delete, set-password, set-email, set-phone, get, update; `session`: list, revoke, delete. — [Better Auth admin v1.8 beta](https://better-auth.com/docs/beta/plugins/admin.md)
- Database-stored roles exist only in the organization plugin. `dynamicAccessControl: { enabled: true }` adds an `organizationRole` table and the endpoints `createOrgRole`, `updateOrgRole`, `deleteOrgRole`, `listOrgRoles` and `getOrgRole`. Creating a role needs `ac:create`, and "a member cannot grant permissions that their own role lacks". `maximumRolesPerOrganization` sets a cap. The default roles are owner, admin and member. — [Better Auth organization plugin](https://www.better-auth.com/docs/plugins/organization)
- Sources disagree on admin-plugin dynamic roles. A GitHub discussion says roles can be loaded from a table through dynamic access control. A community thread says the admin plugin cannot create roles at runtime. The official admin docs (current and v1.8 beta) show only code-defined roles. — [GitHub discussion #4937](https://github.com/better-auth/better-auth/discussions/4937); [Answer Overflow](https://www.answeroverflow.com/m/1360090099764826232); contradicted by [Better Auth admin v1.8 beta](https://better-auth.com/docs/beta/plugins/admin.md)

### Inferences
- Moving to Better Auth's access control would be a step backwards. The admin plugin gives static roles and a comma-separated `user.role`, which 0094 already rejected because it has no foreign keys. The organization plugin's dynamic roles need an organization, and this app has none. The repo's own tables already give what the organization plugin's dynamic access control gives: runtime roles and a no-escalation rule ("grant only what you hold", 0096).
- The one piece worth borrowing from Better Auth's design is its statement shape: resource maps to an action list, checked with `{ resource: [actions] }`. The repo's `PERMISSION_CATALOG` already has this shape.

### Gaps
- I did not check whether Better Auth 1.8 (beta) changes `adminRoles` or the disabled-paths list in a way that affects 0112/0135.

## 3. Product roles (Taskline, Kharcha, Chaal, Marquee): how granular?

### Takeaway
Taskline has a real level ladder (read < comment < edit < manage, plus logTime) from project roles (lead/member/viewer) and team roles (member/viewer), with "own vs any" for comments. Kharcha has only owner/member per group: any current member can edit or delete any expense or payment in the group. Chaal and Marquee have no shared-object roles on the user side (per-user data only). Their admin side uses coarse RBAC verbs.

### Cited Findings
- Taskline: `LEVELS = ["none", "read", "comment", "edit", "manage"]`; `PROJECT_ROLE_LEVEL = { lead: "manage", member: "edit", viewer: "comment" }`. A team role on a team-visible project gives member → edit and viewer → comment. `taskline:manage` gives manage and `taskline:read` gives read. — repo: `src/server/taskline/access.ts:64-73,149-152`
- `can = { view, comment, edit, manage, logTime }`. An archived project drops comment, edit and logTime. `assertCan` raises FORBIDDEN with a localized reason. — repo: `src/server/taskline/access.ts:131-139,207`
- Taskline own-vs-any on comments: `canEdit` only for the author; `canDelete` for the author or `access.can.manage`. — repo: `src/server/taskline/tasks/service.ts:136-137`; `src/server/taskline/collab/service.ts:123,160`
- Creating a project: `admin === "manage" || (settings.projectCreation === "members" && member?.role === "member")`. — repo: `src/server/taskline/access.ts:126`
- DB constraints: `tl_project_member_role_valid` (`lead`, `member`, `viewer`); `tl_member_role_valid` (`member`, `viewer`). — repo: `src/server/db/schema/taskline/project.ts:94`, `workspace.ts:68`
- Decision 0204: one resolver per product. NOT_FOUND for what you cannot see, FORBIDDEN for what you can. `tests/server/taskline-access.test.ts` covers every operation for every caller kind (lead, member, viewer, deactivated, outsider, guest, `taskline:read`, `taskline:manage`). Postgres RLS was rejected. — repo: `docs/decisions/05-taskline.md` 0204
- Kharcha: `kh_group_member_role_valid` is `owner` or `member`. `GroupCan = { edit: current && not archived, manage: current && role === "owner" }`. An expense's or payment's `can` is `sourceCan(group.can.edit, deletedAt)`. So any current member may edit, delete and restore any group expense. Removing people and archiving are the owner's. — repo: `src/server/db/schema/kharcha/group.ts:62-69`; `src/server/kharcha/access.ts:29-40,114,156,187,212`
- Kharcha admins' `kharcha:` permissions "open /admin/kharcha's counts, never anyone's data" (0186). — repo: `src/server/kharcha/access.ts:40`
- No role columns in the Marquee or Chaal schemas (grep for role types found none). — repo: `src/server/db/schema/marquee`, `src/server/db/schema/chaal`

### Inferences
- Taskline has no gap a user would hit, except that "edit" is one level. A member can delete any task, and there is no "contributor: create and edit own only" level. Adding one means adding a level between comment and edit, or an ownership attribute on tasks.
- Kharcha's "every member can edit or delete every group expense" matches Splitwise-style apps. The audit trail (activity, trash window) limits the harm. A per-group setting ("only the payer or the owner may edit or delete") is a plausible option. It would be a rule inside `sourceCan`, not new RBAC.
- Product access is relationship-based (ReBAC: membership and role on the object), which OWASP recommends over pure RBAC for object-level decisions ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)). It should stay in the per-product resolvers, not in the global catalog.

### Gaps
- I did not read every Taskline service to confirm who may delete a task, attachment or sprint. The level analysis comes from `access.ts`.

## 4. Ownership ("update own" vs "update any"), field-level rules, audit of permission changes

### Takeaway
The admin RBAC has no ownership scope. A `test-crud:update` holder edits every row. `createdBy` is stored but used only for idempotency. There are no field-level permissions. Permission and role changes are fully audited in-transaction. Refusals (403s) are not audited.

### Cited Findings
- `createdBy` exists on `test_crud` and the portfolio projects and posts. Its only server use is `insertOnce(..., { isOwn: (existing) => existing.createdBy === options.userId })`. That is a retry-idempotency check: a foreign id gives CONFLICT "the id is taken". It is not authorization. — repo: `src/server/db/schema/test-crud.ts:26`; `src/server/test-crud/repository.ts:187-190`; `src/server/db/crud.ts:110-133`
- Audit actions for RBAC: `role.create`, `role.update`, `role.delete`, `role.permissions`, `user.invite`, `user.roles`, `user.ban`, `user.unban`, `user.sessions-revoke`, `user.impersonate`, `user.impersonate-stop`. Every content create/update/delete is audited too (0173). Rows are written in the same transaction via `withAudit`, so a refused change leaves no row. — repo: `src/features/audit/schema.ts`; `docs/guides/rbac.md` "The audit log"
- The escalation rules (0096): no self-role changes; a non-admin grants, revokes or assigns only permissions they hold; there is always one active admin, with locked rows (0115). — repo: `docs/decisions/01-core.md` 0096, 0115
- The guide's "Live checks" note that refusals come back as `FORBIDDEN` in a serialized 200 body. Nothing says refusals are logged to the audit table. — repo: `docs/guides/rbac.md`
- OWASP: "Permission should be validated correctly on every request"; check access to the specific object (IDOR); test that access is denied by default. — [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

### Inferences
- An `:own` scope only matters with several non-admin editors who should not touch each other's rows. In a one-owner portfolio that is mostly showcase value, but it is the most visible "granular" feature recruiters recognise. It fits the template if `createdBy` is set on every generated table (the generator could add it).
- Repeated FORBIDDENs are a signal (privilege probing). The cheapest form is a `log()` line at `requirePermission` refusal, not audit rows, because audit rows are tied to committed changes.

### Gaps
- I did not verify whether `log()` already records FORBIDDEN refusals in `src/middleware/auth.ts` or the error middleware.

## 5. Cost of change and recommended design

### Takeaway
Keep the current design: code catalog, app tables, matrix, three-layer enforcement and per-product resolvers. Make it more granular in three steps, cheapest first. (a) Split the coarse verbs (`portfolio:write`, `media:write`, `messages:manage`, `roles:manage`, the product `configure` buckets) into create/update/delete, with a data migration that maps old grants to new ones. (b) Optionally add an `own` scope for template resources with `createdBy`. (c) Seed default roles (Editor, Viewer, Moderator) by migration. Do not adopt Better Auth access control.

### Cited Findings (what each change touches)
- Adding or renaming a permission means editing `PERMISSION_CATALOG`, the `labels.ts` `Record<Permission, …>` (a type error if a label is missing), and both `messages/en.json` and `messages/ne.json`. — repo: `docs/guides/rbac.md` "Adding a permission"
- Every guarded function is a row in `GUARDED_FUNCTIONS` (`tests/server/functions-guards.test.ts:13`). The test fails if a function checks a different permission. Splitting `portfolio:write` means editing 24 rows, 24 middleware calls, the `<Can>`/`useCan` sites (6 `portfolio:write` UI sites, 4 route guards) and `sections.ts` permissions. — repo: `tests/server/functions-guards.test.ts`; grep counts above
- Stored grants of removed strings become inert (filtered). So a rename without a data migration silently revokes access from custom roles. A migration (`pnpm db:generate --name rbac_<what>`, then `db:lint --ship`) would `INSERT ... SELECT` the new strings for every role holding the old one. — repo: `docs/guides/rbac.md`; CLAUDE.md MUST 9
- `requirePermission` already takes several permissions (AND), so a function can require two. An OR or scoped check would need a new middleware or a service-level check. — repo: `src/middleware/auth.ts:71-79`
- The generator already emits the four CRUD verbs. Adding `publish`/`export`/`own` to the template means changes in `scripts/new-feature.ts`, the `.tpl` files and the template-matrix test (0314, 0315). — repo: `scripts/new-feature.ts:281-296`; `docs/decisions/09-one-standard.md` 0314, 0315
- A rule changes only by a decision (NEVER 9), and every non-obvious choice needs a decision entry plus `pnpm docs:index`. — repo: CLAUDE.md

### Recommended design (fits repo patterns)
1. **Catalog stays code; verbs normalized.** Each admin resource gets `read | create | update | delete`, plus domain verbs only where a distinct user type exists (`publish`, `moderate`, `curate`, `configure`). Split `portfolio:write` into `portfolio:create|update|delete`, or into per-entity resources (`portfolio-posts:*`, `portfolio-projects:*`) if the owner wants a "blog editor" role. Split `media:write` into `upload|update|delete`, `messages:manage` into `archive|delete`, and `roles:manage` into `create|update|delete|grant` (the 0096 rules still apply on top). Split `taskline:configure` and `marquee:configure` per area only if a real role needs it.
2. **Migration maps old to new** in the same commit. Seed the new strings for every role that held the old one, so no grant is lost (MUST 9, NEVER 10: new migration, never edit a shipped one).
3. **Ownership scope as a modifier, not a new resource:** add `"<resource>:update-own"` / `"delete-own"` actions to the catalog (the type stays a flat union, so the matrix, labels and guard test work unchanged). The service checks `row.createdBy === actor.id` when the caller holds only `-own`. The middleware becomes `requireAnyPermission("x:update", "x:update-own")`, and the ownership check runs in the service after the row is loaded. This is the same pattern as Taskline's `canDelete: own || manage`. Add tests in the PGlite suites (owner, non-owner, any-holder).
4. **Seeded default roles** (Editor, Viewer, Moderator) by migration, as the `admin`/`user` system roles already are (migration 0005), so a fresh install has useful presets. Today `pnpm db:seed demo` makes only demo users (0117).
5. **Products unchanged in kind:** keep the resolvers (0204). Optional Kharcha group setting "only the payer or owner edits or deletes", as a `sourceCan` rule plus a row per function in `tests/server/kharcha-access.test.ts`. Optional Taskline "contributor" level (create, edit own) between comment and edit.
6. **Refusal signal:** `log()` a structured `authz.denied` line in `requirePermission` (not an audit row).
7. **Do not adopt Better Auth access control:** its admin roles are static code with a comma-separated `user.role`, and its dynamic roles need the organization plugin ([Better Auth admin](https://www.better-auth.com/docs/plugins/admin), [organization](https://www.better-auth.com/docs/plugins/organization)). Both were rejected in 0094 for reasons that still hold.

### Inferences (effort)
- Step 1 for portfolio only: about 24 function middlewares, 24 guard-test rows, about 10 UI/route sites, 3 to 6 labels × 2 locales, one data migration, a guide edit and a decision. Roughly half a day to a day of mechanical work. The whole set of splits (media, messages, roles, product configure buckets) is about 2 to 3 times that.
- Step 3 (own scope) is the costliest per resource: service changes, tests, and UI that greys out rows you do not own (`useCan` cannot see row ownership, so the list needs a per-row `canEdit` from the server, as Taskline's comments already get).
- The `projects:update` example in `src/components/crud/record-link.tsx:21` is not in the catalog. It is harmless in a comment, but could point to `test-crud:update`.

### Gaps
- I found no Better Auth documentation dated December 2026 beyond the v1.8 beta pages. Feature claims are as of those pages.
- I did not measure how many existing custom roles in production hold `portfolio:write`. The data migration's effect on live roles is unknown.
