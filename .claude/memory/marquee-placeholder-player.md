---
name: marquee-placeholder-player
description: "Marquee (was Parda) keeps a placeholder player on the owner's /marquee/api routes; never wire unlicensed embed hosts or Viduki-style decryption; no download feature (the owner builds it)"
metadata:
  node_type: memory
  type: project
  originSessionId: 291788ed-8b3b-43fd-bac3-dbfb459aad61
  modified: 2026-12-05T12:00:51.163Z
---

Marquee (named Parda until decision 0345) was built in full as the old plan's section 12 said, with one difference: the player. It plays through the owner's `/marquee/api/{1-4}/movie/:id` and `/marquee/api/{1-4}/tv/:id/:season/:episode` routes, which serve a placeholder for now (owner, 2026-11-04). The owner says they will subscribe to a real provider later.

**Why:** the owner wants the whole product ready so that only the player changes later. Claude declined to wire in the embed hosts measured in the old plan (Vidy, Viduki, XPass, VidRock, VidFast, VidZee, VidLink), because their streams are unlicensed (decision 0228). On 2026-11-29 the owner asked again for those hosts and for a Viduki download integration (reverse-engineered WASM decryption); Claude declined both. The owner then said their own API uses the same token+WASM scheme. Claude declined a client for that scheme, since it decrypts Viduki when pointed there, and offered a plain JSON + API key contract instead. The owner had all download code removed (decision 0350) and will build downloads themselves. Banner ads: the owner said to leave them (2026-11-29).

**How to apply:** build player features against the `marquee` adapter, which obeys commands and takes `{start}`. Don't add adapters, seed rows or lab entries for those hosts, and don't re-add downloads unless the owner asks. Restored on 2026-12-05 from the old `C--template` memory folder (was `parda-follow-plan-placeholder-player`). Related: [[owner-kept-choices]], [[ads-paused]].
