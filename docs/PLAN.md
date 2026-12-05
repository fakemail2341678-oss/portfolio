# Plan: apps open from the portfolio in development (2026-12-05)

In development, every product (Taskline, Kharcha, Chaal, Marquee, the apps) failed to open after a visit that started on the portfolio's home page: "ReferenceError: process is not defined" in `createClientRpc` (`@tanstack/start-client-core` 1.170.39), when a server function's browser stub is created. Starting on `/work`, `/apps` or the app itself worked.

**Cause (reproduced in Chrome, every time):** the home page's process section is `<section id="process">`. A browser makes an element's id a global (`window.process` is the element). When Vite's `/@vite/env` runs, the page is already parsed, so `globalThis.process` exists and `env.mjs` writes `env.TSS_SERVER_FN_BASE` onto the `<section>` instead of making a global. A client navigation away from home removes the section, and `process` with it. Builds are unaffected: there the values are written into the code.

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 1 | The process section's id stops shadowing `process` | low | none | done |

## Task 1: Done

- `process-section.tsx`: `id="process"` is `id="approach"`, with a comment. Decision 0393, index rebuilt.
- Chrome repro (`/` then Kharcha case study then "Try it"): failed every run before (`typeof process` "undefined" on `/app/kharcha`), opens Kharcha after. `pnpm typecheck`, Biome and `pnpm standard` on the file are clean.
- Not run: the full gates (the owner runs them).
