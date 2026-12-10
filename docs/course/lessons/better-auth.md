# Better Auth

Better Auth signs people in: passwords, email codes, Google, passkeys, a second factor, and guests. Its core is small and each of these is a plugin, configured once in `src/server/auth/auth.ts`; the rest of the code reads the session through the app's own helpers ("Who is signed in") and imports the package only at its edges. This lesson reads the plugins and what the code takes from the package.

## What the code takes from it

<!-- table: imports:better-auth -->

- **`betterAuth`** and the plugins are the server's configuration; `createAuthMiddleware` and `APIError` its hooks, which refuse or record a sign-in.
- **`better-auth/react`'s `createAuthClient`** and the `…Client` plugins are the browser's side (`src/lib/auth-client.ts`): the forms call its methods.
- **`better-auth/cookies`** reads and writes the session's cookie where the app needs it outside a request Better Auth handles.
- **`better-auth/crypto`'s `hashPassword`** seeds the tests' and the harness's users with real password hashes, so a test signs in the way a person does.

## The plugins

<!-- code: src/server/auth/auth.ts#plugins -->

<!-- table: imports:@better-auth/passkey -->

<!-- table: imports:@better-auth/drizzle-adapter -->

```quiz last
Click the plugin that must stay last in the list.
<!-- code: src/server/auth/auth.ts#plugins -->
answer: `tanstackStartCookies(),`

It writes the cookies the plugins before it set into the server function's response; placed earlier, a later plugin's cookie would be lost.
```

```quiz encrypted
Why is the email code stored encrypted rather than hashed, as a password is?
- [ ] Encryption is faster to check
- [x] A six-digit code has a million values: anyone holding the hash would try them all in a moment
- [ ] Better Auth can't hash a code

A password is long and unknown, so its hash is safe to keep; a short code's isn't.
```

## Where it is documented

security.md (sessions, CSRF, the rate limits on sign-in) and rbac.md (the roles the `admin` plugin keeps, and the permissions built on them).
