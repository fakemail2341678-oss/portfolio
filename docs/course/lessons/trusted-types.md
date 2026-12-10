# Strings that could run

A few places in the browser turn a string into something that runs: `innerHTML`, `DOMParser`, a script's `src`, `new Worker()`. With Trusted Types (decision 0375) the policy adds `require-trusted-types-for 'script'`, and the browser then refuses a plain string at those places: only a value a named policy made gets through. This lesson reads the policies, in `src/lib/trusted-types.ts`.

## Report first

`CSP_TRUSTED_TYPES` says how strict: `report` (the default) sends the rule in a `Content-Security-Policy-Report-Only` header, so a string that reaches a sink is reported and still works; `enforce` blocks it; `off` sends nothing. The e2e suite fails on a report-only violation like any other, so a flow that writes a string to a sink shows it long before the rule is enforced.

## The default policy, for the libraries

Code the app didn't write (React, the editor, the analytics) writes strings to sinks too, and gets no policy of its own. The browser hands those strings to a policy named `default`, which `src/client.tsx` installs before hydration:

<!-- code: src/lib/trusted-types.ts#default -->

```quiz default-never-throws
Why do the default policy's rules return `null` to refuse, rather than throw?
- [ ] A thrown error would be logged twice
- [x] An exception at a sink reaches the code that wrote to it even under a report-only policy, and would break the page; `null` is only reported
- [ ] The browser ignores exceptions in a policy

Report-only must change nothing a visitor sees. Returning `null` is a refusal the browser reports (and, enforced, blocks); throwing would break the library's own call.
```

## The app's own sinks

The app writes to a sink in three places, and each goes through a function that takes one kind of value:

<!-- code: src/lib/trusted-types.ts#sinks -->

```quiz only-safe-html
Click the line that lets only the sanitizer's output into `innerHTML`.
<!-- code: src/lib/trusted-types.ts#sinks -->
answer: `export const trustedSafeHtml`

Its parameter is `SafeHtml`, a branded string only the server's sanitizer makes ("Rich text"), so a raw string from a form doesn't type-check there. The policy itself passes its input through: the type has already done the checking.
```

## A new sink

A new kind of sink gets a policy of its own in this file, its name in `TRUSTED_TYPES_POLICIES` (the CSP's `trusted-types` directive allows only those names) and a line in the decision. Never a pass-through policy for any string, and never a looser `default`: either would make the rule mean nothing (security.md, "Pitfalls already solved").
