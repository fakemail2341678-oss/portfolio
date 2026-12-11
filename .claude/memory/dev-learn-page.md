---
name: dev-learn-page
description: "/dev/docs is the repo manual (was /dev/learn until 2026-12-09); /dev/learn becomes Sikai, a dev-only course app with accounts; 'learn page' may mean either: check"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2b12a530-e0f2-46bb-aeb4-8811a066b509
  modified: 2026-12-09T17:57:36.144Z
---

**Since Task 38a (2026-12-09, decision 0448):** the manual moved from `/dev/learn` to `/dev/docs`. Its text is `docs/manual/` (`course.md` lists the lessons, `lessons/<slug>.md` one page each at `/dev/docs/<slug>`, `notes/` line notes), and it has the reference at `/dev/docs/reference`. `/dev/learn` becomes **Sikai** (सिकाइ, "learning") at Task 38b: a course app of its own like Taskline, outside the `/dev` shell, with its own design and accounts (guest or signed in), lessons in `docs/course/`. It is still dev-only, 404 in production. The owner refused a public `/learn` page.

When the owner says "learn page", "run page" or "docs page", they mean the page in the running app, not a Markdown file. On 2026-12-05 they thought an edit to `docs/learn.md` had missed the page and said "you are hallucinating", because the reply talked about the file, not the page. After 38b, "learn" may mean Sikai, so check which one they mean.

They want `/dev/docs` to hold everything needed to work in the repo without breaking a convention: every script with all its parameters, the CRUD tutorial, every library and component, naming conventions, the file structure, and which test does what.

**Why:** it is their onboarding manual for themselves and anyone using the project as a template. Sikai is the guided course on top of it.

**How to apply:**
- Talk about changes in terms of what shows on the page, and say that `docs/manual/` feeds it.
- When adding a `package.json` script, add it with its parameters to `docs/manual/lessons/every-script.md`.
- When adding a package, add its line to `PACKAGE_USES`.
- `tests/unit/learn.test.ts` fails when either one is missing.

Related: [[owner-kept-choices]].
