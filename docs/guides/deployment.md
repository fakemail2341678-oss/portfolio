# Deployment (Coolify or Vercel, + Neon or Postgres)

Production runs as a Docker image on a VPS with Coolify ("Coolify (VPS, Docker)" below, 0344). On Vercel, `pnpm build` produces Vercel output through Nitro (`vercel.json`: framework `tanstack-start`); elsewhere a Node server in `.output/`. The server validates its environment on boot and refuses to start if something is missing. The steps below that name Vercel apply to Coolify as well, with its environment page in place of Vercel's.

## First deploy

1. **Database:** create a Neon project. Use the pooled connection string as `DATABASE_URL` and the direct one as `DATABASE_URL_UNPOOLED` (used for migrations). On the direct connection, give the role its limits once (`alter role current_user set statement_timeout = '15s'` and `idle_in_transaction_session_timeout = '30s'`): the pooler refuses them from the app ([database.md](database.md), "The client"; `pnpm diagnose` checks).
2. **Environment** (Vercel project settings; full table in the README):
   - Required: `VITE_APP_TITLE`, `VITE_SITE_URL` (your domain, no trailing slash), `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `EMAIL_FROM`, `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`.
   - Optional: Cloudinary (all three), `CRON_SECRET`, `GEMINI_API_KEY` (from aistudio.google.com/apikey: the free tier turns on the AI features, decision 0378; `AI_DAILY_LIMIT`, 200 by default, caps the calls a day), Sentry, PostHog, Google sign-in, Turnstile (both keys), `AUTH_REQUIRE_ADMIN_2FA=true` once every admin has set up two-factor, `INDEXNOW_KEY` (`openssl rand -hex 16`: published portfolio pages are announced to Bing and the others, seo.md "IndexNow", decision 0498; the same key on every host that serves the domain, never on a preview).
   - Optional: web push for Taskline's and Kharcha's notifications (0380): `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from `pnpm exec web-push generate-vapid-keys` (keep the pair: a new one ends every device's subscription), and `VAPID_SUBJECT` (`mailto:` or `https:`; `BETTER_AUTH_URL` by default). Unset, the opt-in is hidden; the products' service workers (0470) still keep their shell and pages, and show no push.
   - Maintenance: `MAINTENANCE_MODE=true` and a redeploy show every visitor the maintenance page (503) and refuse every server function; `/api/health` and the crons keep working. Set it back to `false` (or remove it) and redeploy (routing-data.md, "The status pages", 0308).
   - `VITE_` variables are baked in at build time. Changing one needs a rebuild.
   - `BETTER_AUTH_URL` must be https: a production deploy refuses to start with an http one, since its session cookies wouldn't be `Secure` (0355). `http://localhost` stays allowed for trying the image.
   - `SERVER_TIMING=true` puts `Server-Timing` on responses while you measure; leave it unset otherwise (0355).
   - Requests are capped at 4.5 MB of body on every host (Vercel's own limit; `MAX_REQUEST_BYTES`, 0355).
3. **Migrate and seed:** from CI or locally against production, run `pnpm db:migrate` (it uses `DATABASE_URL_UNPOOLED`), then `pnpm db:seed admin --email … --password … --name …` (add `--production` where `NODE_ENV` or `VERCEL_ENV` is `production`: the admin is the one seed that runs there).
4. **Deploy.** Then open `/health` (database status; point your uptime monitor at `/api/health`, which answers 503 when the database is down), `/robots.txt`, `/sitemap.xml` (absolute URLs on your domain) and sign in at `/login`.

## Seeds

One entry, `pnpm db:seed <name|all>` (decision 0303); `pnpm db:seed --help` lists the seeds. The seeds themselves, the kit and `--volume` are in [database.md](database.md), "Seeds".

```bash
pnpm db:seed admin --email … --name … --password "…"   # the first admin; the one seed for production
pnpm db:seed all --password "…"      # every demo seed: the core's roles, users and 30 Test CRUD items (0117), then each layer's
pnpm db:seed demo --password "…"     # one seed by name (--help lists them)
pnpm db:seed taskline --reset --password "…"   # remove what the seed wrote, then write it again
pnpm db:seed all --volume --password "…"       # and 20,000 rows in each big list (--size), what pnpm db:explain reads
```

`pnpm dev:local` and the e2e harness seed a fresh database with the same seeds.

## Scheduled jobs

`vercel.json` runs these jobs daily (Hobby plans allow daily crons only). Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; without `CRON_SECRET` the routes answer 404. Each route's `defineCron` names the same schedule, which Sentry's cron monitor expects (observability.md, 0422): change both together, and the Coolify table below.

- `/api/cron/attachments` (03:17 UTC) deletes removed images and day-old unlinked uploads from Cloudinary.
- `/api/cron/guests` (03:41 UTC) deletes guest sessions older than 7 days, with their app data and uploads (decision 0186).
- `/api/cron/taskline` (01:15 UTC: 07:00 in Kathmandu) sends Taskline's due and overdue notices and digests, runs the automations' time triggers, catches repeating tasks up, purges its trash past retention and expires invitations (decision 0214; [taskline.md](taskline.md)). <!-- @taskline -->
- `/api/cron/chaal` (02:45 UTC) deletes Chaal's activity rows older than 90 days (decision 0266). <!-- @chaal -->
- `/api/cron/kharcha` (01:30 UTC: 07:15 in Kathmandu) emails Kharcha's digests, purges its trash past 30 days, clears invites a month past their date and prunes read notifications older than 90 days (decision 0286). <!-- @kharcha -->
- `/api/cron/marquee` (02:30 UTC) refreshes Marquee's title snapshot and its US certificates, rolls up the sources' plays and probe runs into the day's scores, checks followed series for new episodes (at most 1,500, under 35 TMDB requests a second: under a minute) and emails the new-episode digest through Resend (decisions 0229, 0238, 0240 and 0241). <!-- @marquee -->

**Taskline's live boards** (decision 0383) need `TASKLINE_REALTIME_KEY`, an Ably API key (the whole `appId.keyId:secret`; Marquee's key may be the same, and Ably's free tier is enough). Without it open project pages poll every 10 s instead. The key publishes from the server; browsers get a token that may only listen to one project's channel. <!-- @taskline -->

**Marquee's watch parties** (decision 0243) need `MARQUEE_REALTIME_KEY`, an Ably API key (the whole `appId.keyId:secret`), in the Vercel env. Without it the party's UI is hidden and its page is a 404. The key stays on the server; browsers get a token for one party's channel.

**Marquee's source probe** (decision 0238) is a GitHub Actions workflow, not a Vercel cron: `.github/workflows/marquee-probe.yml` runs `pnpm marquee:probe` daily at 01:40 UTC. Set `MARQUEE_PROBE_SECRET` (16+ random characters) in the Vercel env and, with the same value, in the repo's Actions secrets, and the deployed URL as the Actions variable `MARQUEE_PROBE_URL`; without the variable the job is skipped. It takes about a minute per source and title (about 12 minutes a day for 4 sources): after the first runs, check the Actions minutes against the repo's allowance, and run it every other day if they don't fit. <!-- @marquee -->

**Chaal's Lichess connection** (decisions 0255 and 0256) needs `CHAAL_TOKEN_KEY` in the Vercel env: 32 random bytes in base64 (`openssl rand -base64 32`), which seal every connected Lichess token. Without it, connecting is off and the public features work. Keep it secret and never change it in place: to rotate, set `"<new>,<old>"` and drop the old key once its tokens are gone ([chaal.md](chaal.md), "The vault"). Optionally set `LICHESS_CLIENT_ID` (your domain) and `LICHESS_APP_TOKEN` (a Lichess personal token with no scopes: the opening explorer refuses calls without one). The event stream route stays open up to 270 s, under Hobby's 300 s function limit; Chaal needs no cron yet. <!-- @chaal -->

## Every release

- **Gates:** CI runs `typecheck`, `check`, `knip`, `test`, `test:storybook`, `build` and `build-storybook` on every PR and on `main`. Deploy only a green commit.
- **Schema changes:** run `pnpm db:generate`, `pnpm db:lint`, then `pnpm db:lint --ship`, commit the SQL in `drizzle/` (CI fails if the schema and migrations disagree), and run `pnpm db:migrate` before (or with) the deploy. Keep a migration compatible with the version still running (add columns and tables first; drop them in a later release). The rules, the lint, the upgrade test and the checklist for a destructive change are in [database.md](database.md), "Migrations".
- **CSP reporting check (once per project, and after changing the CSP):** on a preview deploy with a Sentry DSN, open the browser console on any page and run `document.body.append(Object.assign(new Image(), { src: "https://csp-check.invalid/x.png" }))`. Within a minute or two Sentry shows a warning `CSP violation: img-src blocked https://csp-check.invalid/x.png`, and the function logs have a `csp violation` line (0139).
- **Legacy images:** migration `0009` drops `test_crud.image` and `test_crud_image` (0160). If a database may still hold Part 1 images, run `attachments:import-legacy` from the commit before 0160 first.
- **Feature flags:** set `POSTHOG_SECRET_KEY` in production so flags are evaluated on the server without a request per page (0154).

## Running a production build locally

```bash
pnpm build
EMAIL_PROVIDER=resend RESEND_API_KEY=re_placeholder BETTER_AUTH_URL=http://localhost:3000 pnpm start
```

- **Email:** production refuses the console email provider. Any `re_…` value works as long as no email is sent.
- **Checks:** run CSP, layout-shift and SEO checks here, not in dev.

## Coolify (VPS, Docker)

The production setup since 0344: the `Dockerfile` at the root, run by Coolify on a VPS. The container migrates the database, then serves on port 3000; its healthcheck reads `/api/health`. The build runs on `node:24-bookworm-slim`, the runtime on `node:24-alpine` (0369): the server's dependencies are JavaScript only, so a new one with a native addon must ship a musl build.

**The image's supply chain (0421).** Both base images are pinned by digest in the `Dockerfile`, and Dependabot's `docker` ecosystem offers a pull request weekly when a tag's digest moves (Node majors move only with `.nvmrc`). Before the push, `docker.yml` scans the smoke-tested image with Trivy: a HIGH or CRITICAL vulnerability that has a released fix fails the job, so nothing is pushed or deployed. The runtime stage removes the base image's npm, npx and corepack, which the server never runs (0501). Fix it by taking the newer base digest or dependency; to accept one, list its ID with the reason in a `.trivyignore` and pass the file as the step's `trivyignores`. The pushed image carries an SBOM and `mode=max` SLSA provenance as attestations (`docker buildx imagetools inspect ghcr.io/<owner>/<repo>:latest --format '{{json .SBOM}}'` reads the SBOM).

**The database.** Keep Neon (nothing changes: the pooled `DATABASE_URL`, the direct `DATABASE_URL_UNPOOLED`), or add a PostgreSQL 17 resource in Coolify on the same server and use its internal URL (`postgres://user:pass@<service>:5432/<db>`, no `sslmode`: the connection never leaves the server's network). On a database of your own, the app sends the statement and idle-transaction limits itself (`sessionLimits`).

**Compression (Task 124).** The build writes brotli and gzip copies of every script, style sheet and font (`compressPublicAssets`), and the server sends them by `Accept-Encoding`. The Node server compresses no page itself: leave Coolify's gzip compression on for the resource (Advanced), or a page goes out raw (Marquee's home is 711 kB raw, about 77 kB compressed). Check with `curl -sI -H "accept-encoding: br, gzip" https://<domain>/ | grep -i content-encoding`.

**The region (Task 124).** Put the VPS in the same region as the Neon project, or the database on the VPS itself. Every page's loader waits for its queries one round trip after another: the portfolio's home sends 7, Marquee's 6 to 13, an admin list about 5 (the `db` line of each response's `Server-Timing` header says how many, with `SERVER_TIMING=true`). At 1 ms a round trip that is nothing; across an ocean, at 100 to 200 ms, it is a second. `pnpm diagnose`, run on the VPS with the production `DATABASE_URL`, prints the time per query and warns over 100 ms.

**Option A, build on GitHub, run on the VPS (recommended; any VPS with 2 GB or more).**

1. In the GitHub repository: Settings → Variables: `VITE_APP_TITLE`, `VITE_SITE_URL` (your domain) and any optional `VITE_` keys. `.github/workflows/docker.yml` builds the image once CI has passed on a push to `main` (decision 0418) and pushes `ghcr.io/<owner>/<repo>:latest` and `:<commit sha>`. A push that fails CI is not built or deployed; Actions → Docker → Run workflow builds a branch by hand.
2. On the VPS, let Docker read the private image: `docker login ghcr.io -u <github user>` with a classic token that has `read:packages` (or make the package public in GitHub).
3. In Coolify: New Resource → Docker Image → `ghcr.io/<owner>/<repo>:latest`. Port `3000`, your domain (Coolify's Traefik gets the certificate).
4. Environment variables (runtime): everything from "First deploy" step 2 except the `VITE_` ones, with `BETTER_AUTH_URL` your domain, plus `TRUSTED_IP_HEADER=x-real-ip` (`cf-connecting-ip` if Cloudflare proxies the domain) and `CRON_SECRET`.
5. Coolify → the resource → Webhooks: copy the Deploy Webhook, the whole URL (`https://<coolify host>/api/v1/deploy?uuid=<resource uuid>&force=false`, on a host GitHub's runners can reach); Keys & Tokens: create an API token with deploy access. Put them in the GitHub repository's secrets as `COOLIFY_WEBHOOK` and `COOLIFY_TOKEN`. From then on, each push to `main` that passes CI builds and deploys. `docker.yml` calls the webhook with a POST: Coolify answers a GET with 405 (0429). To try the pair by hand: `curl --fail --request POST -H "Authorization: Bearer <token>" "<webhook>"` starts a deployment.

**Option B, build on the VPS (8 GB of memory or more).** In Coolify: New Resource → your Git repository → Build Pack **Dockerfile**. Add the `VITE_` variables with "Build Variable" ticked, the rest as in step 4. On a VPS with less memory, add the build variable `BUILD_HEAP_MB=4096` (the build may then run out of memory; use option A).

**Scheduled jobs.** In Coolify → the resource → Scheduled Tasks, one task per job (the container field stays empty: there is one), each command `node cron.mjs <job>`:

| Job | Command | Schedule (UTC) |
| --- | --- | --- |
| attachments | `node cron.mjs attachments` | `17 3 * * *` |
| guests | `node cron.mjs guests` | `41 3 * * *` |
| taskline | `node cron.mjs taskline` | `15 1 * * *` | <!-- @taskline -->
| marquee | `node cron.mjs marquee` | `30 2 * * *` | <!-- @marquee -->
| chaal | `node cron.mjs chaal` | `45 2 * * *` | <!-- @chaal -->
| kharcha | `node cron.mjs kharcha` | `30 1 * * *` | <!-- @kharcha -->

**Healthcheck.** The image's own `HEALTHCHECK` asks `/api/health` every 30 s with Node. Coolify's healthcheck (the resource → Healthcheck), when enabled, replaces it and runs `curl` or `wget` inside the container (Alpine's BusyBox has `wget`). If you enable it: Host `127.0.0.1`, Port `3000`, Path `/api/health`. Leave the host off `localhost`: it can resolve to `::1`, and the server listens on IPv4 only (`HOST=0.0.0.0`).

**Stopping and redeploying (0427).** `docker stop` (a redeploy, a restart) sends SIGTERM, then SIGKILL after its timeout (Docker's default is 10 s). The server stops taking connections and lets the requests in flight finish, for up to 5 s (`SERVER_SHUTDOWN_TIMEOUT`, in seconds); after that it cuts what is left. While it stops, every answer carries `Connection: close`, so a keep-alive connection from Traefik closes after its answer instead of holding the drain open. Then `src/server/plugins/shutdown.ts` waits up to 3 s for the background work started with `waitUntil` (`src/server/http/shutdown.ts`: emails after a commit, counters), ends the database pool and flushes Sentry, and the process exits by itself with code 0. A longer `SERVER_SHUTDOWN_TIMEOUT` needs a longer stop timeout too (the drain plus 3 s must fit inside it), or Docker kills the process first and the container exits 137. The graceful stop is off when `CI` or `TEST` is set (srvx's rule), so never set either on the server. The container log shows `shutting down` and `shut down` lines around it.

**Backups.** Written before the first restore: correct a step if Coolify's or Neon's screens differ.

- *Coolify's PostgreSQL:* add the bucket once (Cloudflare R2 or Backblaze B2: endpoint, region, access key, secret) under S3 Storages. Then the database resource → Backups → a scheduled backup, daily (`0 4 * * *`), saved to that S3 storage, kept 14 days locally and on S3. Each backup is a `pg_dump` custom-format file (`.dmp`).
- *Neon:* nothing to schedule. Restores come from its history, as far back as your Neon plan's restore window: Branches → create a branch from a past time.
- *The monthly drill (Coolify's backups, decision 0426):* `.github/workflows/backup-drill.yml` runs on the 3rd of each month at 05:20 UTC and on demand. It downloads the newest `.dmp` under the prefix, restores it with `pg_restore --no-owner --no-acl --single-transaction --exit-on-error` into a `postgres:17` service, runs `pnpm db:migrate` over it (production migrates on every start, so it applies nothing; a migration shipped after the dump is applied and reported as a warning), migrates an empty database the same way, and compares the two databases' tables and columns. It fails when the newest dump is more than 36 hours old, when the restore reports any error, when a table or column differs, or when `"user"` is empty. The job summary lists the dump's size and age, the migrations, and the number of tables and of rows in all of them: never the bucket, a table's own count or a row, since once the repository is public its logs are too (0431). Setup, once: in the bucket's provider, a token that can only read that bucket; in the repo's Actions settings, the variables `BACKUP_S3_ENDPOINT` (e.g. `https://<account>.r2.cloudflarestorage.com`) and `BACKUP_S3_REGION` (`auto` on R2, the bucket's region on B2), and the secrets `BACKUP_S3_BUCKET`, `BACKUP_S3_PREFIX` (the folder of this database's `.dmp` files: open a backup execution, copy its S3 path and keep everything before the file name), `BACKUP_S3_ACCESS_KEY_ID` and `BACKUP_S3_SECRET_ACCESS_KEY`. Bucket and prefix are secrets so that the logs mask them. Without `BACKUP_S3_ENDPOINT` the job is skipped. A failed scheduled run reaches you through GitHub's Actions notifications (0419).
- *The first drill, by hand:* run the workflow (Actions → Backup drill → Run workflow) and, while its summary is open, count the rows on production (Coolify → the database → Terminal: `psql -U <user> -d <db>`, then the workflow's "Count the rows" query, summed). The total should match the summary's or differ only by what was written since the backup. Then correct this section wherever Coolify's screens or paths differ. The workflow has no production credentials, so this comparison stays a manual step.
- *Restore by hand, into a scratch database, never into production:* on Coolify, add a second PostgreSQL 17 resource, download the newest `.dmp` from the bucket and run `pg_restore --no-owner --no-acl -d "<scratch url>" <file>.dmp` (or the resource's Import Backup). On Neon, the branch is the scratch database. Then point `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`, which `drizzle.config.ts` prefers) at it on your machine and run `pnpm diagnose`: it should report every migration applied. Count a table you know (`select count(*) from "user"`) against production, then delete the scratch database or branch.

**Rolling back.** A release that breaks production goes back to the last good image; the database stays where it is.

1. Find the last good commit: the newest one on `main` whose Docker run deployed and served well (Actions → Docker). Each pushed image is tagged with its full commit SHA beside `latest`.
2. Coolify → the resource → Rollback lists the images it can go back to (only commit tags; Reload images refreshes the list): Roll back to this image. If the SHA isn't listed, General → Docker Registry → Docker Image Tag: the SHA, Save, Redeploy.
3. Check `/api/health`, sign-in and the page that broke, and read the container log.
4. While the tag is pinned, the webhook redeploys the pinned image, so a push to `main` deploys nothing. Once the fix is on `main` and its Docker run is green, set the tag back to `latest` and Redeploy.

The schema never goes back. Migrations only add while the previous release may still run ("Every release"), so the older image runs on the newer schema; on start its migrator finds no migration it doesn't know, and applies nothing. A release that destroyed data is a restore instead (Backups, below). On Vercel: Deployments → the last good production deployment → Instant Rollback; it uses that deployment's build, and the environment variables of the time it was built.

**Failing over to Vercel.** When the VPS is down for longer than a restart, the domain can move to the Vercel project (the secondary host) and back. Prepare it once, while nothing is broken:

- The Vercel project builds `main` (its Git integration, `vercel.json`) and has every variable from "First deploy" step 2, the same values as Coolify's, `VITE_` ones included. `BETTER_AUTH_URL` and `VITE_SITE_URL` stay the domain, so sessions survive the move (same database, same `BETTER_AUTH_SECRET`).
- The database must be reachable from Vercel: Neon is; Coolify's own PostgreSQL is not (it lives on the VPS that is down). On that setup there is no failover without a database elsewhere: restore the newest backup into a Neon branch first ("Restore by hand") and point Vercel at it, knowing the writes since the backup stay behind.
- Leave `CRON_SECRET` unset on Vercel while Coolify serves: Vercel Cron calls the Vercel deployment, not the domain, so with the secret every job would also run there each day (once the lease has passed, digests go out twice). Without it the routes answer 404.
- Give the domain's DNS records a short TTL (300 s), so a move takes minutes.
- Open the Vercel deployment's own URL now and then: `/api/health` there answers 200. A Vercel page that answers `402` with `DEPLOYMENT_DISABLED` is a paused project (its usage or billing page says why), not an app error.

To fail over: in Vercel → Domains, add the domain if it isn't there and note the records it asks for; at the DNS provider, replace the VPS's records with those; set `CRON_SECRET` on Vercel and redeploy; check `https://<domain>/api/health` from outside (`curl -sI`: the `server` header says `Vercel`). To fail back: the VPS's records again, wait out the TTL, check `/api/health` (the header no longer says `Vercel`), then remove `CRON_SECRET` on Vercel and redeploy. Marquee's probe and the uptime monitor follow the domain and need nothing.

**Uptime.** Uptime Kuma, as a Coolify service (New Resource → Service → Uptime Kuma), with its own domain. One monitor: HTTP(s), `https://<domain>/api/health`, every 60 s, one retry before it alerts (it answers 503 when the database is down). Notifications: Telegram (a bot from @BotFather and your chat id) or email over Resend's SMTP (`smtp.resend.com`, port 465, user `resend`, the API key as password). Send the notification's test, then add a second monitor on a path that answers 404 (`/api/health-check-test`), wait for its alert and delete it. Kuma on the same VPS can't report the VPS itself down: add a monitor outside it as well, on any free hosted uptime service, with the same URL, keyword-free (status code only), and alerts to a channel that doesn't run on the VPS. Test it the same way, with the 404 path.

**Admin two-factor.** Once every admin has set up two-factor (account settings), set `AUTH_REQUIRE_ADMIN_2FA=true` in the resource's environment and redeploy (0126): from then on a user with admin permissions and no second factor holds none of them, and the admin area sends them to `/account` to set it up. Check by signing in as an admin and opening `/admin`.

**The first admin.** Run the seed once from your machine against the production database (`pnpm db:seed admin --production --email … --name … --password "…"` with `DATABASE_URL` set to it); the image holds no seeds. Seed the portfolio the same way, once (`pnpm db:seed portfolio`, which never overwrites a profile): until it has its profile, every portfolio page answers 500 (0409).

**Checks after the first deploy:** `/api/health` answers 200, `/robots.txt` and `/sitemap.xml` carry your domain, sign-in works, and a scheduled task's log ends `cron <job>: 200`.

**Locally:** `docker build --build-arg VITE_APP_TITLE=… --build-arg VITE_SITE_URL=http://localhost:3000 -t app .`, then `docker run -p 3000:3000 --env-file .env -e EMAIL_PROVIDER=resend app`. `docker image ls app` gives its size, and `docker ps` shows `(healthy)` once `/api/health` answers.

## Other hosts

Nitro can target other presets (Node, Netlify, Cloudflare). Three things change:
- **Client IP:** behind a reverse proxy, set `TRUSTED_IP_HEADER` to the header it sets (rate limits depend on it, 0344).
- **Cron:** replace the Vercel Cron schedule.
- **Neon driver:** check that the host's runtime supports it.

## Pitfalls already solved

Moved here from CLAUDE.md, which keeps only the ones that apply everywhere. Don't reintroduce them.

- **Running production locally** needs `EMAIL_PROVIDER=resend` and a `RESEND_API_KEY` (any `re_…` placeholder works when emails aren't sent). Production refuses the console email provider.
- **Raw SQL inserts into Better Auth tables** (seeds, scripts) must set `updated_at` on `account` and `session`: those columns have no database default.
- **Redirects and rewrites go in Nitro's `routeRules`** (`vite.config.ts`), never in `vercel.json`: Nitro writes Vercel's routing (`.vercel/output/config.json`), and a rewrite keeps the old URL, which the client router then renders. Production serves the portfolio at `/` on every host (0367).
- **Slow `pnpm dev`?** Run `pnpm diagnose`: a remote database costs a few hundred ms per query from far away; `pnpm dev:local` uses a local one (0155), `pnpm dev:pg` a local Postgres 17 in Docker (0482).
- **`read ECONNRESET` in the dev overlay or logs:** Neon dropped an idle pooled connection (its compute suspends after a few idle minutes). `src/server/db/client.ts` listens for the pool's `error` and logs a `warn`; the next query opens a fresh connection. Keep that listener on any new `Pool` (0251).
