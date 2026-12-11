---
name: template-matrix-rows
description: "Run a row of CI's template job locally in its own worktree directly under C:\\ with its own install; never C:/template paths, never a junctioned node_modules, never chained in the background"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 1878356f-804e-4de0-93bb-c7a7c038477f
  modified: 2026-12-05T12:00:16.706Z
---

The main checkout is `C:\portfolio-ak`. `C:\template` no longer exists; never use it in a path. Put each worktree directly under `C:\` with a short name (for example `C:\m1`), one row at a time, in the foreground, with nothing else heavy running. Each worktree gets its own `pnpm install --frozen-lockfile --prefer-offline` (about 40 s).

**Why:** found in Part 9 Task 101 (2026-11-15). `pnpm strip-demo` runs `pnpm install --no-frozen-lockfile`, so a worktree whose `node_modules` is a junction to the main checkout's fails there and can prune the main one. Three rows chained in the background were killed by the low-memory reaper. The rows are worth running: the first one found three bugs no gate of the full tree shows. On 2026-12-05 the owner said "dont use template path go inside c only".

**Traps:**
- Before reusing a worktree, run `Get-Item <wt>\node_modules -Force | Select LinkType`. Remove a junction with `cmd /c rmdir`. If the main checkout got pruned, run `CI=true pnpm install --frozen-lockfile` in `C:\portfolio-ak`.
- Never run `git config core.hooksPath …` inside a worktree: worktrees share `.git/config`, so it changes the main checkout. Pass `git -c core.hooksPath=/dev/null commit` per commit. Use `REF=$(git stash create)` to test uncommitted fixes.
- Export CI's top-level env (`VITE_APP_TITLE`, `VITE_SITE_URL`, `DATABASE_URL=postgresql://ci:ci@localhost:5432/ci`). Without it knip can't load `drizzle.config.ts` and reports the schema's exports unused.
- After a failed `new:feature`, run `git clean -fd` before the next try.

**How to apply:** for a task that moves files, renames exports or touches strip markers, and only when the owner has asked for the heavy runs ([[tests-only-on-request]]): `git worktree add --detach C:/<short> HEAD`, install there, then follow the template job in `.github/workflows/ci.yml`. A row takes about 3–4 min. Cleaning up: `git worktree remove --force` can leave the folder behind, and `rm -rf` of a folder at the drive's root is blocked, so tell the owner which `C:\<short>` folders to delete.
