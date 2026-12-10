# A scheduled job

Some work belongs to no request: deleting images nobody uses, sending a daily digest, refreshing a catalogue. The host calls a route on a schedule, and that route is written with `defineCron` (decision 0300): a server route with a secret, one run at a time, and its work split into named steps.

## A job

A Nitro route in `src/server/routes`, registered in `vite.config.ts`:

<!-- code: src/server/routes/cron-attachments.ts -->

The host runs it on its `schedule`: Vercel from `vercel.json`, Coolify from the table in deployment.md. `tests/server/cron.test.ts` fails when `vercel.json` and a job's schedule disagree.

## What `defineCron` adds

<!-- code: src/server/http/cron.ts#define -->

## One run at a time

Two instances of the server, or one event delivered twice, could start the same job together. A lease keeps the second out, and Postgres decides who has it:

<!-- code: src/server/http/cron.ts#lease -->

```quiz twice-delivered
The host delivers the same cron event twice, a second apart, while the first run is still working. What does the second request get?
- [ ] 409 CONFLICT: the job is already running
- [x] 200 with `{ ok: true, skipped: "running" }`
- [ ] The job runs twice, since each request is separate

A second run while the lease is held answers 200 and does nothing: the host's log shouldn't show a failure for a delivery it was allowed to repeat. A lease older than 15 minutes belonged to a run that died, and is taken over.
```

## Named steps, each on its own

<!-- code: src/server/http/cron.ts#steps -->

A product's job exports its steps (`<product>CronSteps(db)`), so its tests run them without the route. Steps must be safe to run again: a failed step runs again the next day, on whatever its last run left.
