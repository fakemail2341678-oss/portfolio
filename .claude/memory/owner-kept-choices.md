---
name: owner-kept-choices
description: "Things the owner chose to KEEP against a removal recommendation (Marquee player/ads, template tooling, full browser review, extra test suites, /dev): don't propose removing them again"
metadata:
  node_type: memory
  type: feedback
  modified: 2026-12-05T11:56:55.131Z
  originSessionId: ecbf3073-7979-4965-8f58-8b822fbfbcbd
---

During the 2026-12-04 cleanup the owner was asked about removing these and chose to keep every one of them:

- **Marquee as it is:** the placeholder player, the daily stream-source probe workflow, and Monetag ads with the ad-blocker prompt. They picked "Keep everything" over "catalogue only" despite the legal and reputation warning. "As it is" means no change in either direction: the player stays a placeholder and is never wired to unlicensed embed hosts (decision 0228).
- **The template machinery:** `pnpm strip-demo`, the strip markers in shared files, CI's template job, and the generator test against Test CRUD.
- **The full browser-review matrix** (every page × en/ne × light/dark × 3 widths), locally and in CI.
- **`test:mutation`, `test:visual` and `test:load`**, which never run in CI.
- **The `/dev` area** (demo, `/dev/stack`, `/dev/examples`, `/dev/learn`).

What they agreed to change at the same time: the portfolio is at `/` in production (no Marquee redirect), PLAN citations were stripped, the decisions were split per Part, and pinned patch versions were bumped.

**Why:** these are the owner's settled calls, recorded in decision 0368 ("Kept by the owner's choice").

**How to apply:** don't suggest removing or slimming any of these in a cleanup or optimization pass. If one causes a real problem, report the problem and ask; don't re-open the removal question by default. Strip-demo compatibility must keep working in every change (layer markers kept). Related: [[user-profile]].
