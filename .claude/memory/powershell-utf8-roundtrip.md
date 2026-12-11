---
name: powershell-utf8-roundtrip
description: never edit repo files with PowerShell Get-Content -Raw / Set-Content; it mangles UTF-8 (Nepali) and adds a BOM
metadata:
  node_type: memory
  type: feedback
  originSessionId: b58f0d5a-ed5a-48cc-9ebd-3e56b2d11899
  modified: 2026-11-29T18:21:53.769Z
---

Never rewrite a repo file through Windows PowerShell 5.1 (`Get-Content -Raw` then `Set-Content`/`Out-File`, even with `-Encoding utf8`). Use the Edit or Write tool, or a Node script that reads and writes "utf8".

**Why:** in Task 123 (2026-11-30) a `.Replace()` round trip read two test files as cp1252, so every Nepali string became mojibake (`à¤¨…`), and `-Encoding utf8` wrote a BOM into seven files. Tests failed on the Nepali assertions; it was fixed by re-encoding with a Node script.

**How to apply:** for multi-file mechanical edits use Edit per file; if a script is needed, write it in Node with `readFileSync(file, "utf8")` / `writeFileSync`. Related: [[token-budget]].
