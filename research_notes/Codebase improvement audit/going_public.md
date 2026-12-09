# Going public: what C:/portfolio-ak must revert, check and switch on when the GitHub repository moves from private to public

Scope note. Research done 2026-12-09, read-only. Sources: the repository (git log/show, workflows, scripts, docs), read-only `gh` API calls against the GitHub repository, a throwaway bare clone of the remote (with `refs/pull/*`) in the session scratchpad, and current GitHub Docs. No secret values, emails or the owner's login are copied here; locations are cited as file:line. Repository citations use the form `repo:path:line`; GitHub run facts were read with `gh run view` (read-only).

## 1. What was changed for the private repository, and the exact revert for each file

### Takeaway
Only two commits changed code for the private repository: 3003730 (decision 0416) and 6193c10 (decision 0417). Six tracked files carry the private-repo state (`security.yml`, `scripts/gates/lighthouse.ts`, `scripts/gates/registry.ts`, `docs/guides/testing.md`, plus decision entries and `docs/PLAN.md`). The revert is a new decision **0418** that supersedes 0416 and 0417; 0416/0417 stay unedited (CLAUDE.md NEVER 10). One design question needs the owner: 8 CodeQL findings exist today, and plain "upload" makes G30 stop failing on them.

### Cited Findings
- `git log --all --oneline -i --grep=private` finds only 6193c10 among the relevant commits (the other two hits, fcfb33a and 2a63944, are local-only Claude checkpoint history, Part 9 code reviews, and unrelated). 3003730's message has no "private" in it but is the 0416 commit. — repo: `git log`, `git show 3003730`, `git show 6193c10`
- Decision 0416 (`repo:docs/decisions/10-after-the-plan.md:545-550`): CodeQL job gets `actions: read`; CI lowers every phone Lighthouse floor 5 points (`CI_MOBILE_MARGIN`). Its "Alternatives considered" already says "the repository public again (fixes both…)".
- Decision 0417 (`repo:docs/decisions/10-after-the-plan.md:552-557`): `upload: never`, `output: codeql-results`, a "Fail on findings" step, SARIF artifact on failure, `security-events: read`. It says "When the repository is public again, the upload comes back (the owner says when)". `repo:docs/PLAN.md:45` says "tell me when the repository goes public (the upload comes back, and 0416 can be undone)".
- Other places that mention private-repo state: `repo:docs/decisions/README.md:431` (index entry for 0416; 0417 next to it), `repo:docs/PLAN.md` lines 15-45 (tasks 3-5). `docs/guides/security.md:133` was never changed and still says "findings in the repository's Security tab", which is true again once public.
- Searching `docs/decisions` for "private repositor" finds only 0416/0417 (plus an unrelated "went private" about JSON-LD in `04-portfolio-and-apps.md:21`).

#### File-by-file revert checklist

| # | File:line (current) | Now | Change back to | Origin |
|---|---|---|---|---|
| 1 | `.github/workflows/security.yml:95-97` | comment "A private personal repo has no code scanning…" + `security-events: read` | `# The findings go to the repository's Security tab.` + `security-events: write` (pre-3003730 text) | 6193c10 |
| 2 | `.github/workflows/security.yml:98-99` | `# In a private repo the analyze step reads its own workflow run (0416).` + `actions: read` | **Optional.** GitHub's own CodeQL starter workflow keeps `actions: read` with the comment "only required for workflows in private repositories". It does nothing in a public repo. Either delete both lines (exact revert) or keep them with a neutral comment so a later switch back to private doesn't break the job. Recommended: keep, re-comment. | 3003730 |
| 3 | `.github/workflows/security.yml:116-117` | `upload: never` / `output: codeql-results` | Remove `upload: never` (the default is to upload). Keep `output:` only if item 4 is kept. | 6193c10 |
| 4 | `.github/workflows/security.yml:118-125` | "Fail on findings" step (jq count, prints file:line rule message, `test "$count" -eq 0`) | Exact revert: delete. **Owner choice needed** (see Inferences): with the upload alone the job passes even with findings. | 6193c10 |
| 5 | `.github/workflows/security.yml:126-131` | `upload-artifact` of `codeql-results/` on failure | Delete (the SARIF is in the Security tab once uploaded; one fewer artifact against the quota). | 6193c10 |
| 6 | `scripts/gates/lighthouse.ts:39-44` | JSDoc + `const CI_MOBILE_MARGIN = process.env.CI ? 5 : 0;` | Delete the block (lines 39-44). | 3003730 |
| 7 | `scripts/gates/lighthouse.ts:166-169` | `"categories:performance": ["error", { minScore: (page.performance[device] - (device === "mobile" ? CI_MOBILE_MARGIN : 0)) / 100 }]` (4 lines) | `"categories:performance": ["error", { minScore: page.performance[device] / 100 }],` (one line, pre-3003730) | 3003730 |
| 8 | `scripts/gates/registry.ts:296` (G30) | `how: { ciOnly: "CodeQL in security.yml, failing on any finding (0417)" }` | `how: { ciOnly: "GitHub's code scanning (security.yml)" }` (pre-6193c10), plus `(0418)` if the new decision changes behaviour | 6193c10 |
| 9 | `docs/guides/testing.md:16` (G32 row, `pnpm test:lighthouse`) | "…against the laptop's 3,000 the floors were set on (0413); in CI every phone floor is 5 points lower, for the private repository's 2-vCPU runner (0416). `LHCI_RUNS`…" | Drop the clause "; in CI every phone floor is 5 points lower, for the private repository's 2-vCPU runner (0416)" so it reads "…set on (0413). `LHCI_RUNS=<n>`…" | 3003730 |
| 10 | `docs/guides/testing.md:80` (G30 row) | "CodeQL (`security-extended`; the private repo uploads nothing, any finding fails the job and its SARIF is the run's artifact, 0417)" | "CodeQL" (pre-6193c10) or "CodeQL (`security-extended`, findings in the Security tab, 0418)" | 6193c10 |
| 11 | `docs/decisions/10-after-the-plan.md` (append after line 557) | last entry is 0417 | **New entry `## 0418: The repository public again: CodeQL uploads, phone floors as measured`** with Date, Decision (revert of 0416's margin, 0417's upload: never/check/artifact; what happens to `actions: read`), Why (public runners 4 vCPU/16 GB; code scanning free on public repos; dependency review available), Alternatives considered (keep the SARIF check alongside the upload; keep the margin). Do **not** edit 0416/0417 (CLAUDE.md NEVER 10: "rewrite old decisions"). | new |
| 12 | `docs/decisions/README.md` | index ends at 0417 | Run `pnpm docs:index` (a test fails if the index is behind; CLAUDE.md "Why things are the way they are"). | new |
| 13 | `docs/PLAN.md` | tasks 1-5 of the 2026-12-07 CI plan | Per the owner's memory rule "Plan always", write a new plan for this change (tasks: revert, decision, settings) before editing. | process |
| 14 | `docs/guides/security.md:129-134` | already says "findings in the repository's Security tab" | No change needed for CodeQL. Optionally mention secret scanning/push protection, private vulnerability reporting, Dependabot alerts once enabled (MUST 11: docs move with the code). | — |

- The CodeQL job currently fails on real findings: the last Security run's "Fail on findings" step printed `CodeQL findings: 8`: `src/features/kharcha/spend/lib/query/print.ts:18` and `suggest.ts:27` (js/bad-tag-filter), `src/components/forms/fields/localized-fields.tsx:151` (js/incomplete-multi-character-sanitization), `e2e/flows/marquee.spec.ts:345` (js/identity-replacement), `e2e/harness/build-hash.ts:53` and `scripts/setup-local.ts:38` (js/file-system-race), `src/features/chaal/analysis/lib/import.ts:24` and `tests/unit/env.test.ts:233` (js/regex/missing-regexp-anchor). — `gh run view <latest security.yml run> --log-failed` (read-only)
- GitHub's CodeQL starter workflow permissions: `security-events: write` "# required for all workflows"; `actions: read` "# only required for workflows in private repositories"; `contents: read`. — [actions/starter-workflows codeql.yml](https://raw.githubusercontent.com/actions/starter-workflows/main/code-scanning/codeql.yml)
- "All advanced setup code scanning workflows must have the `security-events: write` permission." — [github/codeql-action README](https://github.com/github/codeql-action/blob/main/README.md)

### Inferences
- The G30 question for decision 0418: (a) exact revert (upload, no in-job check): the 8 findings become Security-tab alerts and G30 no longer blocks a merge by itself; (b) upload **and** keep the SARIF check (`output:` plus the "Fail on findings" step, no `upload: never`): G30 stays a hard gate, but a false positive must be excluded with `query-filters` in a CodeQL config because a Security-tab dismissal does not change the SARIF; (c) upload, drop the check, and make code scanning block merges through a ruleset on `main` (rulesets are free on public repos, see section 4). (b) or (c) keeps "the gates" meaning a failure. Either way the 8 findings should be fixed or justified first, otherwise they appear as open alerts the moment the repository is public.
- Before deleting `CI_MOBILE_MARGIN`, check the margin was the only reason G32 passes: 0416 records phone scores 0.87-0.88 against 0.90 and 0.94 against 0.95 on 2-vCPU runners. On 4-vCPU public runners 0413's calibration held before the switch, so the margin should be unnecessary. Watch the first two or three CI runs after the flip before closing the task.
- Order matters. Flip visibility first, then push the revert. Pushed before the flip, the CodeQL upload fails again with "Code scanning is not enabled for this repository" (0417's error), and the Lighthouse floors fail on 2-vCPU runners.

### Gaps
- Whether `actions: read` is harmful to keep: no source says it is; the starter workflow lists it as private-only, not forbidden.
- No source confirms whether a ruleset can require "code scanning results" on a GitHub Free public repository; I did not fetch that page.

## 2. Which current failures disappear on their own when public, and which need a change

### Takeaway
Going public fixes the runner size (back to 4 vCPU/16 GB), the dependency-review `Forbidden`, and code-scanning availability on its own. Billable Actions minutes stop too. The artifact quota error should stop too, but I found no doc sentence that says so. The code changes in section 1 are still needed, because CodeQL is configured never to upload and the Lighthouse floors are lowered. The Marquee probe and Docker failures have nothing to do with visibility.

### Cited Findings
- Standard Linux runners: public repositories 4 CPU / 16 GB RAM / 14 GB SSD; private repositories 2 CPU / 8 GB RAM / 14 GB SSD (`ubuntu-latest`). — [GitHub-hosted runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- "The use of standard GitHub-hosted runners is free: In public repositories." GitHub Free (private): $12 of compute a month, artifact storage 500 MB shared with GitHub Packages, cache 10 GB per repository; deleting artifacts lowers current storage at once but usage figures update within 6-12 hours, and accrued storage resets at the start of each billing cycle. — [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- "GitHub Packages usage is free for public packages"; the Free plan's 500 MB is "shared with GitHub Actions artifacts". — [Packages billing](https://docs.github.com/en/billing/concepts/product-billing/github-packages)
- The dependency review action "is available for all public repositories"; private repositories need GitHub Code Security or GitHub Advanced Security. The feature needs the dependency graph enabled. — [About dependency review](https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/about-dependency-review)
- "If you want to use code scanning on private repositories, you need a GitHub Code Security license." — [About code scanning](https://docs.github.com/en/code-security/code-scanning/introduction-to-code-scanning/about-code-scanning)
- Observed failures (read-only `gh run list/view`, 2026-12-09):
  - Security (PR #12, 2026-12-07): "New dependencies (pull requests)" fails with `##[error]Forbidden - …/dependency-review#get-a-diff-of-the-dependencies-between-commits`; "Code (CodeQL, javascript-typescript)" fails at "Fail on findings" (8 findings).
  - Nightly (2026-12-09T04:18): G25, G34, G35, G36 fail at `actions/upload-artifact`. Each nightly gate uploads `.data/gates/` with `if: always()` and `retention-days: 14` (`repo:.github/workflows/nightly.yml:58-63`). The browsers job uploads on failure (`:91-96`). The repository holds 137 artifacts.
  - Actions cache: 174 active caches, about 10.45 GB, which is over the 10 GB per-repository cache limit. A cache over the limit gets evicted; it does not fail the job.
  - Marquee probe (2026-12-08): `probe-sources: GET <MARQUEE_PROBE_URL> answered 402.` The deployed target returned HTTP 402. Visibility is not the cause.
  - Docker (2026-12-07): fails at "Deploy on Coolify". `repo:docs/PLAN.md:40` records `COOLIFY_WEBHOOK` holding a host that does not resolve. Visibility is not the cause.

### Inferences
- Disappear on their own once public: the dependency-review `Forbidden` (no config change; the `review` job in `security.yml:41-51` stays as is), the 2-vCPU runner, and the Actions-minute budget. The artifact-quota failure should go too, since the 500 MB quota is a private-repo billing allowance, but see Gaps. Until GitHub recalculates usage, the quota may keep failing for up to 6-12 hours. Deleting old artifacts speeds that up.
- Need a config change: CodeQL (`upload: never` stays never until reverted; section 1), Lighthouse margin (section 1), and enabling the dependency graph if it is off. The dependency-review doc ties the feature to the dependency graph. Public repositories normally have the graph on, but check Settings → Advanced Security.
- Worth doing anyway: change the nightly uploads from `if: always()` to `if: failure()`, or shorten `retention-days`, so a later switch back to private does not hit the 500 MB quota again in days. This changes behaviour and needs a decision.

### Gaps
- No fetched GitHub doc states in one sentence that Actions **artifact storage** is free/unlimited for public repositories. The billing page lists minutes as free for public repos and storage limits only for plans. Treat "the quota error disappears" as likely, not proven; confirm on the first nightly after the flip.
- The 402 from the Marquee probe target was not investigated (out of scope; likely the deployed host's billing or a paused deployment).

## 3. What to check BEFORE flipping to public

### Takeaway
The current `main` (4 commits, re-rooted 2026-12-07) looks clean. Gitleaks already scans its full history on every push, and a pattern scan here found only made-up test values. The real exposure is old history: `refs/pull/1-11/head` on GitHub still point into the pre-2026-12-07 history (root `bce4c8a`, up to 56 commits). That history holds 133 files that are not on `main`, among them `docs/history/**` and `scripts/audit/**`. These refs cannot be deleted by force-push. They become public with the repository unless GitHub Support removes them or the repository is recreated. Also check: personal contact data in the portfolio profile, past workflow logs and artifacts (they become readable), the ghcr image's visibility, SECURITY.md's reporting link (it needs private vulnerability reporting on), and the untracked `research_notes/` folder, which is not git-ignored.

### Cited Findings

**Git history and refs (what becomes public)**
- Remote refs: `refs/heads/main` (4 commits, root 2730bdc), `refs/heads/dependabot/github_actions/actions-e6067171a2` (5, root 2730bdc), and `refs/pull/1…12/head` + `refs/pull/12/merge`. Bare clone of the remote with `refs/pull/*`: 71 commits in all. PRs 1-11 (Dependabot, opened 2026-11-30, closed) have root `bce4c8a`, the history before the 2026-12-07 rewrite. `refs/pull/1/head` reaches 56 commits. — `git ls-remote origin`, bare clone in scratchpad
- Files in that old history and absent from `main`: 133. Among them 99 under `docs/history/` (Part 9 audit JSON and Markdown, removed on purpose 2026-12-04 per CLAUDE.md "History"), 20 under `scripts/audit/`, 5 `scripts/codemods/`, plus `docs/roadmap.md`, `docs/decisions.md`, `src/instrument.server.ts`, and an `.impeccable/critique` file. — bare clone, `comm` of old-history file adds vs `git ls-tree main`
- Local-only refs (not pushed, so not exposed): `refs/heads/chore/node24-and-pinned-minors` (20 commits, root bce4c8a) and about 110 `refs/agents/*/checkpoints/*` refs. `git ls-remote` shows none of them on the remote.
- GitHub marks `refs/pull/*` read-only: a force push "will fail to push any refs starting with `refs/pull/`". After a rewrite, commits may stay reachable "through any pull requests that reference them" and "directly via their commit hashes in cached views". Removal needs GitHub Support. Forks and clones keep the data. — [Removing sensitive data from a repository](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

**Secrets**
- The gitleaks job (`repo:.github/workflows/security.yml:53-71`) checks out with `fetch-depth: 0` and runs `./gitleaks git --no-banner --redact --verbose .` (v8.30.1, pinned by checksum). It scans the checkout's history. On `push` that is `main`, so it does **not** scan `refs/pull/*` or the old `bce4c8a` history. Local G29 (`repo:scripts/gates/registry.ts:287`) runs `gitleaks git --no-banner --redact .` on the local repository.
- `.gitleaks.toml` keeps the default rules (`useDefault = true`) and allowlists by path only: `^tests/`, `^e2e/harness/config\.ts$`, `\.stories\.tsx$`, `^drizzle/shipped\.json$` (decision 0356, `repo:docs/decisions/09-one-standard.md:1376`). 0356 records that the first scan after the 2026-11-30 recreation found 26 values, all made up.
- gitleaks is not installed on this machine, so it was not run. Substitute check: a regex pass over every added line in all 71 remote commits found no live-looking tokens. Patterns: GitHub PAT, AWS, Google `AIza`, OpenAI-style `sk-`, Slack, Resend `re_`, PostHog `phc_`, Neon `npg_`, private-key blocks, Postgres URLs with long passwords. The only long `SECRET/TOKEN/KEY=` assignments were in `e2e/harness/server.ts:121,137,141` (values start `e2e-`, made up; this file is **not** in the gitleaks allowlist, which names `config.ts`), `tests/unit/env.test.ts` and `tests/setup/env.ts`. — bare clone scan, paths only
- `.env` is not tracked (only `.env.example`). `.gitignore:26-27` ignores `.env` and `.env.*`; `.vercel` (`:8`), `.data` (`:20`) are ignored. No file named like `.pem/.key/credentials/id_rsa/.p12/dump/backup` was ever added in any remote commit. `.env.example:59` holds a placeholder Neon URL. `docs/guides/deployment.md:65` has a Resend placeholder (`re_` plus a 14-character placeholder word).
- Secret-scanning state now (read-only API): `secret_scanning: enabled`, `secret_scanning_push_protection: enabled`, `secret_scanning_non_provider_patterns: disabled`, `secret_scanning_validity_checks: disabled`, `dependabot_security_updates: disabled`.

**Personal data, infrastructure details**
- No public IPv4 addresses in tracked files (outside tests and e2e, none other than loopback or documentation ranges). `docs/guides/deployment.md` describes Coolify generically (`https://<domain>/api/health`, line 110; `ghcr.io/<owner>/<repo>`, line 83). No server address or host name.
- Emails: almost all are `@example.com`, `@*.example`, `.invalid` or `.test`. Real-looking addresses: `scripts/lib/portfolio-data/profile.ts:14` (a personal webmail address, the portfolio's contact data; it is in the old history too). `tests/fixtures/tmdb/movie_1283515.en-US.json:1` and `tests/fixtures/lichess/api_team_all.908d7bbe.json:1` are recorded public third-party API responses. The owner's name is at `LICENSE:3`, `PRODUCT.md:56`, `docs/guides/portfolio.md:3,65`, `scripts/lib/portfolio-data/profile.ts:9,22`, and `docs/decisions/09-one-standard.md:495,1012,1035,1054`.
- The Neon hostnames in `tests/server/db-pool.test.ts:59-60`, `tests/unit/db-connection-string.test.ts:4,29` and `tests/unit/env.test.ts:6` are fabricated (`ep-x-…`, `ep-quiet-cell-123…`).
- `docs/decisions/06-marquee.md:493` names the Vercel project host (a public `*.vercel.app` deployment anyway).
- The commit author email on all commits is a personal webmail address (`git log` author field). It is public once the repository is. A noreply address can only be applied by rewriting history.
- `LICENSE` is MIT, `Copyright (c) 2026 <owner's name>`.
- `SECURITY.md:5` tells reporters to "open a security advisory … (GitHub's 'Report a vulnerability')" through `../../security/advisories/new`. That form exists only when private vulnerability reporting is enabled. Its current state is `{"enabled": false}` (read-only API).
- `research_notes/` (these audit notes) is untracked and **not** in `.gitignore`. A careless `git add -A` would publish it.

**Workflow risks for a public repository**
- No workflow uses `pull_request_target`, `workflow_run` or `self-hosted`. Every workflow sets top-level `permissions: contents: read`. Exception: `docker.yml:21-23` adds `packages: write`, but it runs only on `push` to `main` and `workflow_dispatch`. Every `actions/checkout` sets `persist-credentials: false`.
- Secrets used: `COOLIFY_WEBHOOK`, `COOLIFY_TOKEN` (`docker.yml:88-89`, push to main only), `MARQUEE_PROBE_SECRET` (`marquee-probe.yml:48`, schedule/dispatch only). No `pull_request` job reads a secret. Fork PRs get no secrets on public repos anyway.
- Variables are not masked: the Marquee probe log prints `MARQUEE_PROBE_URL` in clear (`marquee-probe.yml:47`). Docker build args print `VITE_*` vars (`docker.yml`). All past run logs become public with the repository. These values are already public (the deployed site and its client bundle), but review them.
- Repository setting `default_workflow_permissions: read`, `can_approve_pull_request_reviews: false` (read-only API). Default for personal-account repositories: read for `contents` and `packages`. In public repositories the default fork-PR policy is "all first-time contributors require approval to run workflows". The options are first-time-new-to-GitHub, first-time, or all external contributors. — [Managing GitHub Actions settings for a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)
- `ci.yml` and `nightly.yml` use `actions/cache` (keys built from `hashFiles`). The repository has no environments (`total_count: 0`), and `main` is not protected (`Branch not protected`, no rulesets).
- The ghcr image: `repo:docs/guides/deployment.md:84` tells the VPS to `docker login ghcr.io` with a `read:packages` token "or make the package public". A linked package "inherits the access permissions (but not the visibility) of the linked repository", and "Once you make a package public, you cannot make it private again." — [Package access control and visibility](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility)

### Inferences
- **Decide on the old history before the flip.** If nothing in `docs/history/**`, `scripts/audit/**` or the other 133 old files is sensitive, leaving them is acceptable: they are audit records. To keep them private, the options are (a) ask GitHub Support to remove `refs/pull/1-11` and cached views, or (b) recreate the repository from `main`, which loses PRs, issues, Actions history and settings. Either way, run gitleaks over the old commits first. The CI job never scans them.
- **Run gitleaks over everything the remote will expose**, not only `main`. In a mirror clone with `git fetch origin '+refs/pull/*/head:refs/pull/*/head'`, run `gitleaks git --redact --log-opts="--all" .`. The local `pnpm gates --only=G29` scans only the local repository's default log, and its `.gitleaks.toml` allowlist applies.
- Also check before the flip: past Actions run logs and the 137 artifacts become readable. Delete artifacts you do not want public, for example nightly `.data/gates/` reports, which come from the harness with made-up data. Delete old runs if any log printed something private. Masked secrets show as `***`.
- Personal data is by design (a portfolio): contact email, name, LICENSE holder. The owner should confirm `profile.ts:14` is meant to be public. Note too that commit metadata exposes the author email (see GitHub's "keep my email private" plus a noreply address for future commits).
- Add `research_notes/` to `.gitignore` or delete it, before or right after the flip.

### Gaps
- gitleaks was not run, because it is not installed. The regex pass is a weaker substitute and covers only common token formats.
- The ghcr package's current visibility could not be read: `gh` lacks `read:packages`.
- I did not read the contents of the 133 old-history files. Only their names and an email and IP grep over the tips of `refs/pull/1` and `refs/pull/11` were checked. The grep found only `profile.ts` and the TMDB fixture.

## 4. GitHub features to enable once public, and private-only references in config

### Takeaway
After the flip, enable private vulnerability reporting (SECURITY.md depends on it), Dependabot alerts and security updates, non-provider secret patterns, and a ruleset on `main`. Secret scanning and push protection are already on. Keep the existing **advanced** CodeQL workflow, with upload restored, and do **not** turn on default setup: default setup blocks SARIF uploads from CodeQL workflows. Add CODEOWNERS if a ruleset requires code-owner review. `.github/dependabot.yml` has nothing private-specific.

### Cited Findings
- Secret scanning "runs automatically for free" on public repositories. — [About secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning)
- Push protection for users "is enabled by default" and stops you pushing secrets to public repositories. Repository-level push protection is separate, and anyone with write access can bypass it with a reason, which creates an alert. — [About push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection). The repository already reports both `secret_scanning` and `secret_scanning_push_protection` as `enabled` (read-only API).
- Default setup vs advanced: SARIF files with CodeQL results "can't be uploaded while default setup … is enabled". The fix is to disable default setup or stop the uploads. — [Troubleshoot SARIF uploads: default setup enabled](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/troubleshoot-sarif-uploads/default-setup-enabled)
- Private vulnerability reporting: "Owners and administrators of public repositories can allow security researchers to report vulnerabilities securely". Enable it under Settings → Security and quality → Advanced Security → Private vulnerability reporting → Enable. — [Configuring private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository). Current state: disabled.
- Rulesets are available "in public repositories with GitHub Free and GitHub Free for organizations"; private repositories need Pro, Team or Enterprise. — [Managing rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets) (wording confirmed via search snippet). Current state: `main` not protected, no rulesets.
- The dependency review action needs the dependency graph. — [About dependency review](https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/about-dependency-review). Dependabot alerts: `GET /repos/…/vulnerability-alerts` returns 404, which means alerts are disabled. Dependabot security updates: `disabled`.
- `.github/dependabot.yml`: weekly npm and github-actions updates, 7-day `cooldown`, groups, ignores `@types/node` majors (decision 0369). Nothing refers to visibility. No other repository config refers to private-only behaviour, apart from the files in section 1. Grep for `0416|0417`: `security.yml` (2), `PLAN.md` (3), decisions file (2), decisions README (2), `testing.md` (2), `lighthouse.ts` (1), `registry.ts` (1).
- There is no CODEOWNERS file (`CODEOWNERS` and `.github/CODEOWNERS` are absent). Repository: `allow_forking: true`, `has_issues: true`, `has_wiki: true`, `has_discussions: false`, `deleteBranchOnMerge: false` (read-only API).

### Inferences
Recommended order on the day:
1. Finish the section 3 checks and decide on the old PR-ref history.
2. Flip visibility.
3. Enable private vulnerability reporting, Dependabot alerts and security updates, the dependency graph if it is off, and non-provider secret patterns (optional; may flag test values).
4. Under Actions → General, keep "Require approval for first-time contributors" (the default) or choose "all external contributors" for a solo portfolio. Keep workflow permissions on read.
5. Push the section 1 revert with decision 0418 and `pnpm docs:index`.
6. Confirm Code scanning shows the uploaded CodeQL analyses, and keep default setup **off**.
7. Add a ruleset on `main`: block force pushes and deletion, require the CI and Security status checks, optionally require code scanning results. A solo owner pushing directly to main (the memory rule "commit on main") must add themselves as a bypass actor, or the rule blocks their own pushes.
8. Optional: turn off the wiki, turn on auto-delete of head branches, add `.github/CODEOWNERS`, but only if a ruleset requires code-owner review.
9. Watch the first CI, Security and Nightly runs: G32 without the margin, the CodeQL upload, dependency review on the open Dependabot PR #12, and the nightly artifact uploads.

### Gaps
- I did not verify whether a ruleset's "require code scanning results" rule is available on Free public repositories (see section 1, Gaps).
- The cause of the "Dependabot Updates" failure on 2026-12-07 was not investigated.
