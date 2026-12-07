#!/usr/bin/env node
/**
 * `pnpm test:network` (G41, decision 0408): e2e/network/*.spec.ts against the e2e harness's
 * production build: writes with the network down or the answer lost, a slow 3G first paint,
 * and TMDB, Lichess, Cloudinary and Gemini down or timing out through the harness's faults
 * (e2e/harness/faults.ts). It sets NETWORK, so playwright.config.ts adds the `network`
 * project, and runs one worker: a fault fails a service for every page of the harness. Other
 * arguments go to Playwright (a file or `--grep` for some tests).
 */
import { spawnSync } from "node:child_process";

const result = spawnSync(
	process.execPath,
	["node_modules/@playwright/test/cli.js", "test", "--project=network", "--workers=1", ...process.argv.slice(2)],
	{ stdio: "inherit", env: { ...process.env, NETWORK: "1" } },
);
process.exit(result.status ?? 1);
