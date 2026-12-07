/**
 * G31: Marquee's source probe against the e2e harness (decision 0399). The harness's sources are the
 * app's own placeholder player (no MARQUEE_PLAYER_BASE), so no outside host is played. A fresh
 * harness has no catalogue snapshot, so the daily cron runs first (as it does before a live probe);
 * then `probe-sources.ts --dry-run --strict` plays each source and fails when one doesn't play.
 * Nothing is posted: the harness's standings stay as the e2e flows expect them.
 *
 *   node scripts/gates/probe-local.ts    # the harness must be up (`pnpm gates` starts it)
 */
import { spawnSync } from "node:child_process";
import { E2E } from "../../e2e/harness/config.ts";

const cron = await fetch(`${E2E.baseURL}/api/cron/marquee`, {
	headers: { authorization: `Bearer ${E2E.cronSecret}` },
	signal: AbortSignal.timeout(120_000),
});
if (!cron.ok) {
	console.error(`[probe] GET /api/cron/marquee answered ${cron.status}: the catalogue snapshot was not filled`);
	process.exit(1);
}
const probe = spawnSync(process.execPath, ["scripts/probe-sources.ts", "--dry-run", "--strict", "--seconds=15"], {
	stdio: "inherit",
	env: { ...process.env, MARQUEE_PROBE_URL: E2E.baseURL, MARQUEE_PROBE_SECRET: E2E.probeSecret },
});
process.exit(probe.status ?? 1);
