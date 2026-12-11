---
name: ads-paused
description: "Monetag ads live in Parda only since 2026-11-17 (decision 0301); the owner first put them site-wide, they were paused, then rebuilt Parda-only"
metadata:
  node_type: memory
  type: project
  originSessionId: 2ceb861a-0567-4408-a14e-7e32594bcc57
  modified: 2026-12-05T12:00:27.638Z
---

The owner wants Monetag ads (MultiTag: push notifications, in-page push, vignette, popunder; tag `https://quge5.com/88/tag.min.js`, data-zone 311177; push zone 12279218 on `3nbf4.com`). After a broken site-wide try (paused in `e7cffb8`), on 2026-11-17 the owner said "only in Parda ads", and decision 0301 built it: Parda's browsing pages only (not the player, parties, forms, kids' profiles), after consent, leaving an ad page is a full page load, `/sw.js` served by a route, CSP loosened on those pages only.

**Why:** ads elsewhere (admin, apps, portfolio) would break the strict CSP and the e2e review, and the owner asked for Parda only and for "good places, no bad UX".

Parda is now Marquee (0345): the ads code is in src/features/marquee/ads/. The deploy moved to Coolify (0344), so the env vars go in Coolify, not Vercel.

**How to apply:** don't add ads to other sections without the owner asking; changes go through `src/features/marquee/ads/` and decision 0301. The owner accepted that the push worker is registered at `/` (sees the whole site for a consenting visitor). The owner sets the four env vars in Coolify (and in Vercel for the secondary host). Related: [[owner-kept-choices]], [[marquee-placeholder-player]].
