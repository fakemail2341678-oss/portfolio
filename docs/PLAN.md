# Plan: G9 on a root commit (2026-12-07)

The previous plan (the 44 gates, Tasks 1–15, all done) left git with the history rewrite of 2026-12-07; decisions 0400–0413 and `docs/guides/testing.md` record what it built.

The first push of the new history (one commit, `0b87e0c`) failed CI's G9 step "Commit messages". `github.event.before` (`2bda066`, the old head) is not in the clone, so the workflow falls back to `${TO}~1..${TO}`, and a root commit has no parent: `fatal: ambiguous argument '0b87e0c…~1..0b87e0c…': unknown revision`. The script crashed before it checked any message.

## The owner's choices (2026-12-07)

- Fix it so a root commit is checked on its own.
- Force push (2026-12-07): the one commit reworded to `chore: init`, the fix folded into it, so CI checks the root commit through the new fallback.

## Status

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 1 | `.github/workflows/ci.yml` G9 step: when `TO` has no parent, check `TO` alone; testing.md and a decision if the fallback is documented there | low | none | done |

## Task 1: G9 on a root commit (done)

- `ci.yml`: the step checks `FROM..TO`, else `TO~1..TO`, else `TO` alone (a root commit). Decision 0414; testing.md (G9) says so.
- Checked locally with a missing base against the root commit: the third branch ran, one commit checked, `ïnit` reported (exit 1), as expected before the reword.
- Left for the owner: the Actions variables and secrets (VITE_SITE_URL, VITE_APP_TITLE, COOLIFY_WEBHOOK, COOLIFY_TOKEN, MARQUEE_PROBE_URL, MARQUEE_PROBE_SECRET, the optional VITE_* ones).
