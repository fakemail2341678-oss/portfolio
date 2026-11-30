#!/usr/bin/env node
/**
 * `pnpm test:visual` (Part 9 Task 123a, decision 0352): the visual snapshots of
 * e2e/visual/visual.spec.ts against the e2e harness's production build. It sets VISUAL, so
 * playwright.config.ts adds the `visual` project; other arguments go to Playwright
 * (`--update-snapshots` after an intended change, `--repeat-each=3` to check they are stable).
 */
import { spawnSync } from "node:child_process";

const result = spawnSync("pnpm", ["exec", "playwright", "test", "--project=visual", ...process.argv.slice(2)], {
	stdio: "inherit",
	shell: process.platform === "win32",
	env: { ...process.env, VISUAL: "1" },
});
process.exit(result.status ?? 1);
