# Permissions, from the catalog to the page

Who may do what is a list of permissions, `<resource>:<action>`, written in code. Roles are sets of them, edited by admins; a user's permissions are read from the database on every request and checked in three places: the server function, which is the protection, the route, which answers with a real 403 page, and the UI, which hides what can't be used. This lesson reads the catalog, how a user's permissions are resolved, and the route's check; the server's check, `requirePermission`, was read in "Who may call", and the UI's, `useCan`, in "Who is signed in".

## The catalog

<!-- code: src/features/rbac/lib/permissions.ts#catalog -->

Every resource follows, each with its actions. From the catalog come the types every check is written with:

<!-- code: src/features/rbac/lib/permissions.ts#types -->

```quiz typo-permission
A guard is written `requirePermission("test-crud:edit")`. When is the mistake found?
- [ ] When an admin opens the page and is refused
- [x] By the type check: `Permission` is the union of every `<resource>:<action>` in the catalog, and `test-crud:edit` isn't one
- [ ] Never: an unknown permission is simply never granted

The catalog is `as const`, so its strings are literal types, and `Permission` is built from them. A label is keyed the same way (`Record<Permission, …>`), so a new permission without its label is a type error too.
```

## Resolved on every request

<!-- code: src/server/rbac/repository.ts#resolve -->

The session is read on every request, never cached in the cookie, and `permissionsForUser` with it: a role changed, a user banned or a grant removed applies on the user's next request. The request memoizes it, so a page's loaders and the functions they call share one lookup.

```quiz admin-reads-nothing
How many queries does `permissionsForUser` send for an admin?
- [x] None: the admin flag means every permission, so it returns the catalog
- [ ] One, the same as everyone
- [ ] Two: the baseline role, then the custom roles

Better Auth's `role = "admin"` is the superuser flag. The `admin` row in the roles table is there for display and holds no permission rows; a guest and a banned user get nothing, also without a query.
```

## The route's check

A route that needs a permission checks it in `beforeLoad`, so a direct visit renders the forbidden page, with a 403 status during server rendering:

<!-- code: src/features/rbac/lib/route-guard.ts -->

Neither the route nor the hidden button is the protection: someone can call the server function without opening either. Every protected function runs its own `requirePermission`, and `tests/server/functions-guards.test.ts` lists each one with the permission it checks.

## Adding a permission

<!-- doc: docs/guides/rbac.md#adding-a-permission-or-a-resource -->
