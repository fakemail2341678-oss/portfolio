# Tests beyond the browser: mutation, load, Lighthouse, ZAP and Semgrep

Notes for the module "Tests in the browser and beyond", its last four lessons: mutation testing (`stryker.config.mjs`), load (`scripts/load-test.ts`, `scripts/gates/k6.ts`, `scripts/gates/k6-script.ts`), Lighthouse (`scripts/gates/lighthouse.ts`) and the two security scans (`scripts/gates/zap.ts`, `scripts/gates/zap-accepted.ts`, `scripts/gates/semgrep.ts`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## stryker.config.mjs#what
<!-- lines: all -->

### `export default {`

Stryker's config, plain JavaScript.

### `plugins: [`

Vitest runs the tests against each mutant,

### `vitest: { configFile: "vitest.mutation.config.ts"`

with a config of its own (the tests that pin the mutated files down, nothing slower), and every test of it for every mutant (`related: false`), not only those Vitest thinks import the file.

### `mutate: [`

The files Stryker changes, one small edit at a time: money, the list contract and its SQL,

### `// Auth, RBAC and guests`

then who may do what: the session middleware, the session, guests, permissions and the route guard, the roles' service, the one function of the roles' repository that answers a user's permissions (a file's lines can be named), the auth policy, the guest sessions' server code.

## stryker.config.mjs#run
<!-- lines: all -->

### `// Static mutants`

A mutant in code that runs when a module loads (a schema built once) is tested too: skipping them reported checked code as untested.

### `ignoreStatic: false,`

The setting.

### `Copied into every sandbox otherwise`

Stryker copies the project into a sandbox per worker: the databases, builds and reports stay out.

### `ignorePatterns: [`

The folders.

### `concurrency: "50%",`

Half the processors run sandboxes at once.

### `reporters: [`

The progress in the terminal, then an HTML report to read the survivors in, and the JSON beside it.

### `Under 85% the run fails`

The score is the share of mutants the tests killed. Every part measured 89 to 97% once its survivors were killed, so under 85 means new code nothing tests.

### `thresholds:`

90 and over is green in the report, under 80 red, under 85 a failed run.

### `tempDirName:`

The sandboxes' folder.

## scripts/load-test.ts#run
<!-- lines: all -->

### `The value at fraction`

The 95th percentile, by the nearest rank:

### `export const percentile = (`

the values sorted, and the one at that rank (the 190th of 200 for 0.95).

### `One endpoint's run`

One endpoint, asked `requests` times by `concurrency` callers at once.

### `const times: number[] = [];`

Each answer's time, and how many answers had each status that wasn't 200.

### `const caller = async () => {`

A caller takes the next request while any are left, times the whole answer (its body read), and counts a status that isn't 200.

### `// A warm-up, so the first compile`

One request first, not counted.

### `await Promise.all(Array.from(`

Then the callers, all at once.

## scripts/gates/k6.ts#budgets
<!-- lines: all -->

### `Each run's p95 budget per kind`

Each run's budget per kind of request, about three times what was measured, so a slower machine passes and a page several times slower fails.

### `const BUDGETS:`

Per run: pages and heavy pages read flat out, writes, the spike, the soak; the measured values beside each.

### `How much the app server's memory may grow`

The soak's other limit: its memory may grow 150 MB at most.

## scripts/gates/k6.ts#scenarios
<!-- lines: all -->

### `A run's scenarios`

What k6 does in each run: its scenarios, how many writes to prepare, and whether a reader pauses between pages.

### `function scenariosOf(`

The run, and the soak's length.

### `const writes = (rate: number, duration: number)`

Writes come at a fixed rate a second (an arrival rate), with up to 40 virtual users to keep it if answers slow down,

### `const reads = (vus: number, duration: number)`

reads from a fixed number of virtual users, each asking again as soon as it is answered.

### `switch (run) {`

The four runs.

### `case "reads":`

Ten readers for a minute, no pause.

### `case "writes":`

Six writes a second for a minute: 360 to prepare.

### `case "spike":`

The spike: readers that pause a second,

### `executor: "ramping-vus",`

from none to 50 in ten seconds, 50 for twenty, back to none.

### `case "soak":`

The soak: five readers and two writes a second for its whole length.

### `The run's thresholds`

What fails a run inside k6:

### `function thresholdsOf(`

the run's name, and whether it writes.

### `const thresholds: Record`

No failed request and no failed check, ever,

### `for (const [kind, budget] of`

and each kind's p95 under its budget,

### `if (kind === "write" && !withWrites) continue;`

skipping writes when none are planned (a stripped project) and heavy pages when none are listed.

### /^\s*thresholds\[/

The threshold, on the request duration tagged with its kind.

### `return thresholds;`

All of them.

## scripts/gates/k6.ts#soak
<!-- lines: all -->

### `if (name === "soak") {`

After the soak, its memory:

### `const settled =`

the samples of its second minute (the server warmed up),

### `const last =`

and of its last minute.

### `if (settled.length === 0`

No samples: the soak was too short, or the harness gave no process id. A soak of three minutes or more fails then: it was meant to measure.

### `} else {`

Otherwise the growth between the two medians,

### `const over =`

over the limit fails the run,

### `failed ||= over;`

and the row says the before, the after and the limit,

### `writeFileSync(`

with the samples kept beside the plans.

## scripts/gates/k6-script.ts#reads
<!-- lines: all -->

### `A public page, in turn`

What a reader does: the next page of the list, as a first visit (no cookie, English).

### `export function reads() {`

k6 calls it for each iteration of a reading scenario.

### `const page = plan.reads[`

The page, by the iteration's number across the whole test.

### `const response = http.get(`

The request, not following a redirect (a redirect is a failure to look at),

### `tags: { kind:`

tagged with its kind, so the budgets read their own times, and its path, so the summary names it.

### `check(response,`

A check: a 200. A failed check fails the run's thresholds.

### `if (plan.think > 0) sleep(plan.think);`

A pause, in the runs that think.

## scripts/gates/lighthouse.ts#calibrate
<!-- lines: all -->

### `The phone's CPU slowdown for this machine`

Lighthouse slows the CPU by a fixed factor, so a slower machine would simulate a slower phone. The factor is scaled to the machine first.

### `async function phoneSlowdown(`

One desktop run of the sign-in page,

### /^\s*const config = /

its config written to a file of its own,

### `if ((await lhci(["collect"`

collected,

### `const reports = readdirSync(`

and its report read for the machine's `benchmarkIndex`.

### `const benchmark =`

4× on the reference machine, scaled by this one's index against it, between 1× and 8×, to one decimal.

### `console.log(`

Said, so a run's scores can be read against it.

## scripts/gates/lighthouse.ts#collect
<!-- lines: all -->

### `rmSync(DIR, { recursive: true, force: true });`

The last run's reports go. Each page was already asked once in both languages, to find where it is served after its redirects, which also warms the server's caches and the database.

### `const proxy = await startProxy({`

An HTTP/2 proxy with brotli in front of the harness, as the hosts serve the pages,

### `const slowdown = await phoneSlowdown();`

then the phone's slowdown for this machine.

### `let collected = 0;`

One collection per group of pages and device.

### `const skipped = (page: Page)`

A page's group is the audits it is scored without: a noindex page's `is-crawlable`, which its noindex fails on purpose, and any the harness fails rather than the page (`harnessOnly`, such as a stand-in image served over plain HTTP).

### `const groups = new Map`

The pages, grouped by those audits, since Lighthouse takes them once per collection.

### `for (const [group, members] of groups)`

Each group, as a phone and as a desktop:

### `const urls = members.flatMap(`

its addresses, each with its device in the query.

### /^\s*const config = /

Its config: the URLs, the runs per page (the best counts),

### `const skipAudits = group`

the group's audits back as a list,

### `chromeFlags:`

the proxy's own certificate accepted,

### `Lighthouse merges a partial`

the desktop preset, or the phone's defaults with this machine's slowdown,

### `...(skipAudits.length ?`

and those audits left out.

### `writeFileSync(config,`

Each collection adds to the ones before; one that fails stops the run.

### /^proxy\.close\(\);$/

The proxy goes.

### `const assertMatrix = pages.flatMap(`

What each page, language and device must score:

### `"categories:accessibility":`

accessibility and SEO 100,

### `"categories:best-practices":`

best practices 95,

### `"categories:performance": [`

performance over the page's own floor for the device (on CI, the phone's floor five points lower: its runner is slower).

### /^\s*const assertConfig = /

Written as a config,

### `await lhci(["upload"`

the reports kept as files,

### `const status = await lhci(["assert"`

and checked: lhci's exit code is the gate's.

## scripts/gates/zap.ts#judge
<!-- lines: all -->

### `const report = JSON.parse(`

ZAP's report: every alert, each with the places it was found.

### `const used = new Set<string>();`

The accepted entries met this run, and the alerts no entry accepts.

### `for (const alert of alerts) {`

Each place of each alert,

### `const where = english(`

its path without the locale prefix,

### `const accepted = ACCEPTED.find(`

is accepted when an entry has its rule, and its paths and evidence (when the entry narrows them) match.

### `if (accepted) used.add(`

Otherwise it is refused, with its rule, name, risk and place.

### /findings not accepted/

The count,

### `const unseen = ACCEPTED.filter(`

and the accepted entries this run didn't meet, so the list can shrink.

### `if (refused.length > 0) {`

Any refused alert fails the gate, each listed once, with where to read the full report.

### `console.log("[zap] every alert is accepted");`

Otherwise, the gate passes.

## scripts/gates/zap-accepted.ts#entry
<!-- lines: all -->

### `One accepted alert.`

An accepted alert:

### `ZAP's alertRef`

ZAP's id for the rule (with its variant),

### `ZAP's name for it`

its name, for whoever reads the list,

### `Why the app does what ZAP reports.`

why the app does it, which is the point of the entry,

### `Only on these paths`

and, to keep it narrow, the paths it may be found on

### `Only when ZAP's evidence`

and the evidence it may quote.

## scripts/gates/semgrep.ts#suppress
<!-- lines: all -->

### `A suppression says why`

Every code file git would commit, read line by line:

### `const bare: string[] = [];`

the suppressions without a reason are collected,

### `if (!/\.(ts|tsx|js|mjs|cjs|jsx)$/.test(file)) continue;`

in code files only,

### `readFileSync(file, "utf8")`

where a line holds `nosemgrep`

### `if (/(\/\/|\/\*)\s*nosemgrep/.test(line)`

but not `nosemgrep: <rule> -- <reason>`.

## scripts/gates/semgrep.ts#verdict
<!-- lines: all -->

### `const kind = (error: ScanError)`

An error's kind.

### `Semgrep's parsers skip a construct`

A file parsed in part was still scanned: a note. Any other error left a file unchecked: a failure.

### /Semgrep \$\{report\.version\}/

The counts, then each note,

### `for (const error of failed)`

each error,

### `for (const finding of report.results) {`

each finding, with its file, line, rule, severity and the first line of its message,

### `for (const where of bare)`

and each suppression without a reason.

### `if (report.results.length > 0`

Any of the three fails the gate, with how to fix it.

### `console.log("[semgrep] no findings");`

Otherwise, it passes.
