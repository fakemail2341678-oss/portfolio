# Who is signed in

The server reads the session on every request and puts it in the router's context; shared code reads it from there through `useSession` ("Reads that wait"). This lesson reads what surrounds it: the session's shape and the helpers that act on it, the sections that skip it, guests, the browser's auth client, the hooks that show or hide what the user may do, and signing out.

## The session's shape

<!-- code: src/lib/session.ts -->

```quiz forget-reads
After signing out, why does the app drop every cached read no component is using?
- [ ] To free memory
- [x] Loaders read with `staleTime: "static"`, and many keys don't name the user, so whoever signs in next in the same tab would be served the last user's rows
- [ ] The server refuses a cached read after a sign-out

An admin list's key is the same for every admin. Kept, the next person to sign in would see the previous one's rows from memory. What is on screen stays until the page changes, so nothing suspends mid-navigation.
```

## Sections that never read it

<!-- code: src/lib/session-scope.ts -->

## Guests

<!-- code: src/lib/guests.ts -->

## The browser's auth client

<!-- code: src/lib/auth-client.ts -->

## What the user may do

<!-- code: src/hooks/use-can.ts -->

```quiz can-protects
A page hides "Delete" with `<Can permission="test-crud:delete">`. A user without the permission sends the delete request by hand. What happens?
- [ ] It succeeds: the button was the check
- [x] The server function refuses it: `requirePermission` runs first in every protected function
- [ ] The router refuses the request before it reaches the server

`<Can>` only decides what to show. The server is the authority (CLAUDE.md, MUST 4): the function checks the permission before its input is even validated.
```

## Signing out

<!-- code: src/hooks/use-sign-out.ts -->
