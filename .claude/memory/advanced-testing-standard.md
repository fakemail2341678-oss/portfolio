---
name: advanced-testing-standard
description: "Owner wants very advanced testing, no corner unsafe; all 13 proposed suites approved 2026-12-05 (44 gates, docs/PLAN.md) (Lighthouse CI, k6, ZAP, real Postgres, API, fuzzing...)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: fcf869cb-4443-40b5-bd57-fc6ddf9e3bd3
  modified: 2026-12-05T16:35:12.779Z
---

The app's testing must be very advanced and leave no corner unsafe: every layer (static, unit, server, API, browser, accessibility, performance, load, security, database, deploy) has a suite that would catch a regression there.

On 2026-12-05 Claude proposed additions to the existing stack (Vitest + PGlite, fast-check, Storybook + a11y, Playwright flows + browser review with axe, visual snapshots, Stryker, homegrown load test, CodeQL, gitleaks, pnpm audit). The proposal: Lighthouse CI, an API/HTTP contract suite, k6 load/soak/spike, OWASP ZAP baseline DAST, Semgrep, server tests on real Postgres, schema-driven fuzzing of server functions, Firefox/WebKit flows, Linux visual snapshots, network-fault e2e, Docker image smoke test. **Status: all 13 approved on 2026-12-05;** the work is Tasks 1–15 of `docs/PLAN.md` ("the 44 gates").

**Why:** the owner said on 2026-12-05: "app testing should be very advanced not leaving any corner unsafe", and asked for a researched test stack to approve.

**How to apply:** when writing a feature, cover each layer it touches, not only the cheap ones. When a corner has no suite, say so and propose one. Approved suites join [[gates-run-everything]]. Tests still follow [[robust-ci-tests]].
