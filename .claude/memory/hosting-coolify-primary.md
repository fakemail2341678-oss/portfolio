---
name: hosting-coolify-primary
description: Coolify (Docker on VPS) is the main host from 2026-12-04; Vercel is kept as a secondary target
metadata:
  node_type: memory
  type: project
  originSessionId: 033c9a06-61c5-4675-88de-2364509f1718
  modified: 2026-12-05T11:52:20.567Z
---

From 2026-12-04 the user hosts the app mainly on Coolify (Docker image on a VPS, `Dockerfile`). Vercel stays supported as a secondary target.

**Why:** the user said so while asking for a repo cleanup; Vercel support must not be removed as "unneeded".

**How to apply:** keep `vercel.json`, `@vercel/analytics`, `@vercel/functions` and Vercel paths in code. Optimize, document and test for Coolify first (cron via Coolify scheduled tasks, Docker image size, health checks). Don't drop Vercel without asking.

**Live hosting work is the owner's.** On 2026-12-04 they said "hosting leave it i will ask for you on guide of it", and it was taken off the roadmap. Don't start server-side setup on your own: checking the live site, S3 backups with a test restore, Uptime Kuma on `/api/health`, checking the scheduled jobs. When they ask, give a step-by-step guide based on `docs/guides/deployment.md`. Decision 0384 lists these as still open. Related: [[dev-db-neon-remote]].
