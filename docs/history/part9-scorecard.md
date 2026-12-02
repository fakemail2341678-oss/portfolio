# Part 9: the scorecard (Task 127a)

Part 9 set out to make the repository one standard everywhere, fast to work in, server-rendered, safe, tested, documented and easy to learn. This page takes each claim and names the test or the number that proves it. Where a claim holds only in part, it says so.

Every "before" is Task 98's baseline (`docs/history/part9-audit.md`, decision 0295, measured 2026-11-14 at `c39ee78`). Every "after" was measured on 2026-12-02 on the same laptop, with the same scripts, into `docs/history/part9-after/` (decision 0365). Each claim's proof is a check that runs on every change, unless it says it was measured once.

## 1. Uniform: one way for each thing

**Claim:** every file is in its standard place with its standard name, and each job (a write, a read, a list, a guard, an error, a timer, a key) is done one way.

**Proof that runs on every change:** `pnpm standard` (`tests/unit/standard/standard.test.ts`): 32 rules, **0 deviations**, and any new deviation fails. The list of known deviations that let the code catch up is gone (0363). The generator writes Test CRUD's code (`generator-test-crud.test.ts`), so a new feature starts in the standard's shape.

**Measured once, by Task 98's audit scripts** (`node scripts/audit/all.ts`):

| What | Before | After |
| --- | ---: | ---: |
| Writes through raw `useMutation` / the write hook | 151 / 71 | 0 / 282 |
| Writes with an optimistic update the audit expected | 158 to make | 83 left, each a write class that waits for the server (15.6) |
| `useQuery` with no `enabled` and no reason | 135 of 197 | 0 of 109 |
| Server functions with the guard chain `require…`, then `with…` | 559 of 582 | 588 of 588 |
| Server functions with a standard verb | 454 of 582 (128 domain or folded verbs) | 498 of 588 (90 domain verbs, each in the standard's list) |
| Bare `throw new Error` in server code | 63 | 0 |
| Lists with paging of their own | 5 | 0 (19 on the list contract, 16 with no paging and their reason) |
| Hooks outside a `use-*.ts` file | 39 of 84 | 1 of 125 |
| Components whose name ends in a role | 176 of 467 | 293 of 500 |
| Server folders with a prefixed file name | 11 | 0 |
| Double casts (`as unknown as`) | 19 | 7 |
| `useHotkeys` call sites (one key map now, `SHORTCUT_KEYS`) | 13 | 1 |

The audit's own heuristics are older than the standard and stricter in places ("feature folders out of shape" 120 → 54 counts folders the standard allows, such as a product's modules); the standard's rules are what the code is held to.

**Held in part:** effects went from 118 to 134 and lint suppressions from 67 to 91 (each with its reason, as the standard requires), as Part 9 added the write engine, the feeds and the keyboard. Neither is a rule of the standard.

## 2. Fast: the gates and the pages

**Claim:** the gates take less time than before, and the pages stay within their budgets.

| Gate (every suite whole) | Before | After |
| --- | ---: | ---: |
| `pnpm typecheck`, no cache | 1 min 45 s | 25 s |
| `pnpm typecheck`, nothing changed | 58 s | 3 s |
| `pnpm check` | 15 s | 3 s |
| `pnpm knip` | 7 s | 6 s |
| `pnpm i18n:check` | 6 s | 6 s |
| `pnpm test` | 3 min 26 s, 2,534 tests | 2 min 13 s, 3,627 tests |
| `pnpm test:coverage` | 5 min 28 s | 2 min 50 s |
| `pnpm test:storybook`, both passes | 1 min 48 s, 39 MB left free | 3 min 10 s, 1,272 MB left free |
| `pnpm build` | 1 min 34 s | 2 min 19 s |
| the bundle budget | 2 s | 3 s |
| `pnpm build-storybook` | 1 min 16 s | 39 s |
| `pnpm test:e2e` | 73 min 26 s, 3,832 tests | 64 min 35 s, 4,379 tests |

**Proof that runs on every change:** `pnpm gates` narrows every gate to what changed (0296), so a typical change runs in minutes, not the full set's time. The bundle budget (`scripts/check-bundle.ts`) fails a build over 300 kB of entry JavaScript; the e2e review fails a page over `MAX_PAGE_QUERIES` (15) or its `QUERY_BUDGETS` line, and `e2e/flows/performance.spec.ts` fails a route change over its budget (0353). `pnpm db:explain` fails a list's SQL over its time budget on the volume seed (0303).

| Page measure | Before | After |
| --- | ---: | ---: |
| Entry JavaScript (budget 300 kB) | 297.1 kB | 298.5 kB |
| Lighthouse, `/` (mobile, median of three) | 95 | 99 |
| Lighthouse, `/app/taskline` | 100 | 100 |
| Lighthouse, `/app/marquee` (Parda then) | 78 | 76 (83 at Task 124) |
| Lighthouse, `/app/chaal` | 99 | 98 |
| Lighthouse, `/app/kharcha` | 99 | 99 |
| Database queries of 318 pages' server renders, summed (first counted by Task 124) | 2,943 | 2,907 |
| Pages over the default budget of 15, each with its `QUERY_BUDGETS` line | 70 | 70 |
| Routes adding 100 to 200 kB / over 300 kB of JavaScript | 50 / 8 of 227 | 103 / 6 of 234 |

**Held in part:** `pnpm build` is slower (more routes, brotli copies of every asset since 0353), and Storybook's two passes take longer because they run on one page at a time when memory is short: the point was that they stop running the machine out of memory (39 MB free before). The entry JavaScript is 1.5 kB under its budget, so the next route added has little room, and twice as many routes add 100 to 200 kB, as the write engine brought TanStack DB to the products' pages (0294, 0304). **Marquee's home scores 76:** its largest paint is the billboard's first picture (4.6 to 5.3 s simulated, 3.5 s at Task 124), though its blocking time fell from 372 to 284 ms. Every other landing scores 98 to 100, and the portfolio's `/about` 93.

## 3. Server-rendered: the first load asks for nothing more

**Claim:** every page's first paint comes from the server, and the browser asks the server for nothing while the page loads.

**Proof that runs on every change:** the e2e review (`e2e/support/review.ts`) fails a page that calls a server function before idle (0306), on every page in both locales, both themes and three widths. The no-JavaScript flow (`e2e/flows/no-js.spec.ts`) fails a page whose server HTML holds a skeleton. The standard's `read-path` rule fails a `useQuery` without `enabled` or its reason.

| What | Before | After |
| --- | ---: | ---: |
| Pages that called a server function while loading | 79 of 302 (118 calls) | 0: the review fails any |
| `useSuspenseQuery` (read in the loader, rendered on the server) | 180 | 197 |
| Routes with a loader | 181 of 257 | 188 of 261 |

The audit's "routes that read without a loader" (23 → 15) counts child routes whose data their layout's loader reads; the review above is the proof that nothing is fetched after the paint.

## 4. Safe

**Claim:** the server refuses what the user may not do, input is validated, secrets stay out of logs, and dependencies and code are scanned.

**Proof that runs on every change:**

- `tests/server/functions-guards.test.ts`: every server function file declares its guards; all 588 functions run `require…`, then `with…`. `tests/server/functions-contract.test.ts` calls every function's chain. Each product's access test (`tests/server/<product>-access.test.ts`) lists every function and who may call it.
- `function-validator`: every function with input validates it with a `z.strictObject` (483 with input; 105 take none).
- `tests/server/middleware.test.ts`: the headers and the CSP on every response, the nonce, Chaal's worker and Lichess origins on Chaal's pages only, Cloudinary's and Turnstile's only when configured (0364).
- `.github/workflows/security.yml`: `pnpm audit` (production dependencies at moderate, all at high), dependency review, gitleaks over the history, CodeQL. `pnpm audit --prod` finds nothing (0364's overrides).
- The threat model and its rules: `docs/guides/security.md`; reporting: `SECURITY.md`.

**Reviewed once:** Task 125 fixed the earlier review's 7 open findings and Task 125a the fresh review's, each with a test that failed before its fix (0354, 0355). The code reviews of Tasks 126 to 126e found 441 things and fixed 424, the rest kept with their reasons (0357 to 0362).

## 5. Tested

**Claim:** every kind of code has the tests its kind needs, and a floor keeps coverage from falling.

| What | Before | After |
| --- | ---: | ---: |
| Vitest | 207 files, 2,534 tests | 313 files, 3,627 tests |
| Coverage, lines / branches / functions | 57.5% / 46.2% / 42.2% | 62.1% / 50.5% / 46.6% |
| `src/server` lines | 92.2% | 94.8% |
| `src/middleware` lines / branches | 68.7% / 72.4% | 100% / 92.5% |
| `src/hooks` lines | 72.6% | 89.2% |
| `src/lib` lines | 87.0% | 93.0% |
| Storybook | 77 files, 394 stories a pass | 81 files, 423 tests a pass |
| e2e | 3,832 tests (3,624 review checks, 208 flows) | 4,379 tests (3,816 review checks, 563 flows) |

**Proof that runs on every change:** `pnpm test:coverage` in CI fails under a floor per kind and layer (`vitest.config.ts`, 0351; the middleware's raised to its new measure here). Property tests (`fast-check`) on the list contract, fractional ordering and Taskline's and Kharcha's access. CI runs e2e on Postgres 17 and Linux Chrome, the way production runs.

**Run by hand, not on CI:** `pnpm test:mutation` (Stryker on money, lists and access), `pnpm test:load` (p95 per endpoint), `pnpm test:visual` (kept off CI until it has Linux images) (0352).

## 6. Documented

**Claim:** the docs say what the code does, and the decisions say why.

**Proof that runs on every change:**

- `documented-export`: every export of the shared folders, `tests/utils` and `scripts` has its doc comment, which `/dev/learn/reference` shows (0316).
- `tests/unit/learn.test.ts`: every block of code on the Learn page is the real file's, between its markers.
- `tests/unit/decisions-index.test.ts`: the index of `docs/decisions.md` is the one `pnpm docs:index` writes from its headings (0365). Before this task the index said "309 entries" and listed fewer than there were.
- Every guide is listed in CLAUDE.md; the messages are checked by `pnpm i18n:check`.

**Measured once** (`node scripts/audit/docs.ts`): 905 paths in backticks across CLAUDE.md, README.md and the guides (683 before), none missing; every `pnpm` command they name exists; every decision they cite has an entry once 0364 and 0365 are in.

**Fixed in this task:** the architecture guide and the README still said the app deploys to Vercel (it runs on Coolify since 0344); the README's commands lacked `pnpm standard`, `pnpm docs:index`, `pnpm db:lint` and Task 123a's test commands; the Kharcha guide named three folders that had moved; the testing guide's timing table is Task 127a's.

## 7. Easy to learn

**Claim:** a developer or an AI session can find the one way and copy it.

**Proof that runs on every change:**

- `/dev/learn` (`docs/learn.md`): the path in order, its code taken from the real files; `/dev/learn/reference` built from the source (0316).
- `/dev/examples`: a working page for every shared module, or its line in `NO_EXAMPLE` (`tests/unit/dev-examples.test.ts`, 0317).
- `pnpm new:feature` (and `--in <product>`) writes a feature in the standard's shape and inserts it into the shared lists; its output matches Test CRUD's line for line where it can (`generator-test-crud.test.ts`, 0319).
- The devtools' "This page" panel names each route's file, feature, reads, checks and guide (0317).
- `CLAUDE.md` holds what most tasks need; the rules in `.claude/rules/` load with the files they cover; the skills (`plan-task`, `gates`, `new-feature`, `server-function`, `migration`) are the recipes.

**Not measured:** how long a new developer takes to ship a feature. No one new has tried it yet.

## Left for the owner

- **Marquee's home on Lighthouse** (76): the billboard's first picture is its largest paint; worth a look before the next performance task.
- **Push and watch CI.** The fixes of 0364 were reproduced and checked on Postgres 17 and Linux Chrome here, but CI is the proof.
- **Marquee's player** plays no video until a provider is connected (0228); **Chaal's four redesigns** wait for the owner (0275).
- **Visual snapshots** need Linux images before they can run on CI (0352).
- **Folders from Task 127's matrix** at the drive's root (`C:\m1` to `C:\m17`, `C:\t`, `C:\t101`, `C:\t32`, `C:\tb`, `C:\te`, `C:\tm`): Claude can't delete them.
- **A first outside developer** following `/dev/learn` would be the real test of claim 7.
