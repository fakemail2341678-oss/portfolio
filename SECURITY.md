# Security policy

## Reporting a vulnerability

Please report it privately: open a [security advisory](../../security/advisories/new) on this repository (GitHub's "Report a vulnerability"), not a public issue. Say what is affected, how to reproduce it, and what an attacker gains.

You will get an answer within a week. A confirmed issue is fixed with a test that failed before the fix, and credited in the advisory unless you ask otherwise. Please give us 90 days, or until a fix ships, before publishing.

## Scope

In scope: the code in this repository and the app it builds (the portfolio, the showcase apps, Taskline, Marquee, Chaal, Kharcha and the admin).

Out of scope: denial of service by volume, findings that need a compromised device or browser, missing headers without an attack that uses them, rate limits that only slow a single client, and the services the app calls (Neon, Cloudinary, Resend, Lichess, TMDB, PostHog, Sentry), which have their own programs.

## Supported versions

Only `main` is supported. The app is deployed from it.

## How the app is protected

The threat model, the defences and the rules that keep them are in [docs/guides/security.md](docs/guides/security.md). Every server function's guard and every product's access rules have tests (`tests/server/functions-guards.test.ts`, the access matrices), and CI scans dependencies, the git history and the code on every push.
