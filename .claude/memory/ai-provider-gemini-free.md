---
name: ai-provider-gemini-free
description: "AI features use Google Gemini on the AI Studio free tier, not the paid Claude API"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 945a7b20-da48-4830-92a9-42ec143c1a80
  modified: 2026-12-04T17:52:42.101Z
---

AI features in this repository (roadmap 3.4 and later) use Google Gemini through `@tanstack/ai-gemini` with an AI Studio free-tier key (`GOOGLE_API_KEY`/`GEMINI_API_KEY`), not the paid Claude API, even where the roadmap names Claude models.

**Why:** the owner said on 2026-12-04: "use gemini i want to use free google api not paid claude one".

**How to apply:** pick a model on Google's free tier (checked 2026-12-04: `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, …). The free tier lets Google use the content, so the owner chose on 2026-12-04: private data (Kharcha receipts, Taskline tasks) goes only through an opt-in button that says it goes to Google Gemini; with no key every AI control is hidden.
