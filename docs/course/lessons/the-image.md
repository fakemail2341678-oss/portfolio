# The image: migrate, serve, stop

Production runs as a Docker image on a VPS, with Coolify around it (decision 0344); Vercel is the second host, from the same build. The image starts by running the migrations, then serves, and when it is stopped (a redeploy, a restart) it finishes what it is doing before it exits. This lesson reads those three parts; the build, the hosts and the backups are deployment.md.

## The runtime image

The `Dockerfile` builds in one stage and runs in another, which carries only the built server, the migrations and the job script:

<!-- code: Dockerfile#runtime -->

```quiz healthcheck-host
Why does the healthcheck ask `127.0.0.1`, not `localhost`?
- [ ] `localhost` needs a DNS lookup
- [x] `localhost` can resolve to `::1`, and the server listens on IPv4 only (`HOST=0.0.0.0`)
- [ ] Docker forbids `localhost` in a healthcheck

The same holds for Coolify's own healthcheck, when it is turned on: host `127.0.0.1`, port 3000, path `/api/health` (deployment.md, "Coolify").
```

## The migrations, as it starts

<!-- code: scripts/docker/migrate.ts -->

Every pending migration runs before the server takes a request, so the new code never meets the old schema. The release still running meets the new one, which is why migrations only add ("Migrations the running release survives"). Rolling back to an older image needs nothing of the database: its migrator finds no migration it doesn't know, and applies nothing.

```quiz two-containers
Two containers start at the same moment, during a redeploy. What keeps them from running the same migration twice?
- [ ] Drizzle's journal table
- [x] `pg_advisory_lock`: the second waits for the first, then finds nothing left to apply
- [ ] Docker starts one container at a time

The lock is Postgres', so it holds across machines. Its number is arbitrary; what matters is that every container asks for the same one.
```

## A clean stop

`docker stop` sends SIGTERM, and after ten seconds SIGKILL. The server stops taking connections and lets the requests in flight finish, for up to five seconds; then this plugin finishes the rest:

<!-- code: src/server/plugins/shutdown.ts -->

`shutdown()` (`src/server/http/shutdown.ts`) waits up to three seconds for the work still running after its answer ("Work after the answer"), then ends the database pool and flushes Sentry, and the process exits by itself with code 0. The container's log shows `shutting down` and `shut down` around it.

## Jobs on a schedule

Coolify runs each job as a scheduled task inside the container, `node cron.mjs <job>`: a script that calls the job's route on the container's own server with `Authorization: Bearer $CRON_SECRET`, as Vercel's cron does on the other host ("A scheduled job"). The schedules are in deployment.md, "Scheduled jobs".
