# Two security scans: ZAP and Semgrep

The security tests in Vitest and the api suite check the rules this code knows about. Two outside tools look for what it doesn't: OWASP ZAP crawls the running app as an attacker's scanner would and reports what its answers give away (`pnpm test:zap`), and Semgrep reads the source for patterns that are known to go wrong (`pnpm test:semgrep`). Both run from Docker images pinned by digest, and both fail on anything not fixed or accepted with a reason. This lesson reads how each judges what it found.

## ZAP: every alert accepted with a reason, or a failure

ZAP's baseline scan spiders the harness for two minutes, then runs its passive rules over every answer: headers, cookies, what a page discloses. Each alert it may report is an entry:

<!-- code: scripts/gates/zap-accepted.ts#entry -->

And the gate judges each place of each alert against the entries:

<!-- code: scripts/gates/zap.ts#judge -->

```quiz zap-narrow
ZAP reports a missing header on `/admin/users`, and an accepted entry for the same rule says `paths: /^\/api\//`. What happens?
- [ ] It passes: the rule is accepted
- [x] It fails: the entry accepts the rule only on the paths it names, so the admin page's alert is refused
- [ ] It is reported as unseen

An entry is as narrow as its reason. A new place for an old alert is a new question.
```

## Semgrep: fixed, or suppressed with its reason

Semgrep scans every file git would commit with its TypeScript, React, Node, OWASP top ten and secrets rules. Before the scan, the gate checks the suppressions:

<!-- code: scripts/gates/semgrep.ts#suppress -->

After it, the verdict:

<!-- code: scripts/gates/semgrep.ts#verdict -->

```quiz suppression
Click the line that fails a suppression written as `// nosemgrep` with no reason.
<!-- code: scripts/gates/semgrep.ts#suppress -->
answer: `if (/(\/\/|\/\*)\s*nosemgrep/.test(line)`

A suppression is a decision about a finding; `-- <reason>` keeps the decision readable where the finding was.
```

## Writing one

- **A ZAP alert is fixed in the app** (a header in the server's middleware, a cookie flag) when it can be. When the app means it, add an entry to `ACCEPTED` with `paths` and `evidence` as narrow as the reason, in the same commit.
- **A Semgrep finding is fixed** when it can be. When it is a false positive, suppress it on the line above: `// nosemgrep: <rule-id> -- <reason>`. A rule that judges nothing here goes in `EXCLUDED` with its reason; a path that never ships goes in `.semgrepignore`.
- **An accepted entry ZAP stops finding** is reported: delete it.
- **Run them:** Docker running, `pnpm gates --only=G36` (ZAP, which starts the harness) and `pnpm gates --only=G37` (Semgrep). The reports land in `.data/gates/zap` and `.data/gates/semgrep`.
