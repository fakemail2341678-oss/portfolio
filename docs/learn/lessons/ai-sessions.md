# Rules for AI sessions

How an AI session works in this repository: what it reads first, which recipes it follows, and what it never does.

- Read `CLAUDE.md` first, then the rules of the area (`.claude/rules/`), then the guide. `AGENTS.md` says the same for other tools.
- Follow the recipe for a repeated job in `.claude/skills/`: `new-feature`, `server-function`, `migration`, `gates`.
- Fix what the editor hook reports (Biome, then `pnpm standard` for the file) before going on.
- Never skip a gate, or weaken a test or a rule of the standard to pass one.
- Docs move with the code, and records keep their words: old decisions are not rewritten.
