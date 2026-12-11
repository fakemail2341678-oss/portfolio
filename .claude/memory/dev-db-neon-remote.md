---
name: dev-db-neon-remote
description: "Dev DATABASE_URL is Neon in us-east-2, about 300 ms per query from Nepal; slow dev requests are usually the DB; fix by cutting queries, not only by changing dev setup"
metadata:
  node_type: memory
  type: project
  modified: 2026-12-05T11:52:07.086Z
  originSessionId: ecbf3073-7979-4965-8f58-8b822fbfbcbd
---

As of 2026-12-05 the owner's dev `DATABASE_URL` points at Neon in `us-east-2`. From their machine in Kathmandu a query takes about 300–350 ms, and a new connection about 3.5 s. Neon can also suspend when idle. That made guest sign-in time out with a 504 (fixed in decision 0391 by batching Taskline's sandbox seed), made "Ask about my work" slow (decision 0387), and makes logout and first loads feel slow.

The owner said on 2026-12-05: "i wont keep neon always if it will be bad for performance later do what you recommended". Where the production database runs relative to the Coolify server is unknown; it was asked and not answered.

**Why:** remote-database latency looks like a code bug in dev, and the owner wants fixes that also hold up in production.

**How to apply:** when a dev request is slow or times out, count its queries and check the timings in the `slow request` log before suspecting other code. Prefer fixes that cut or batch queries. Mention `pnpm dev:local` as a dev-only workaround, but not as the whole fix. Don't assume Neon is permanent. Related: [[hosting-coolify-primary]].
