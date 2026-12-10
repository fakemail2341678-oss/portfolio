/**
 * G36: OWASP ZAP's baseline scan (spider, then passive rules) against the e2e harness's production
 * build, from ZAP's Docker image pinned by digest (decision 0405). It never scans another address.
 * Every alert ZAP reports must be accepted in zap-accepted.ts, with its reason; any other alert
 * fails, informational ones included. An accepted entry the scan no longer finds is reported, so
 * the list can shrink.
 *
 *   node scripts/gates/zap.ts    # Docker and the harness must be up (`pnpm gates --only=G36` starts both)
 *   ZAP_MINUTES=3 …              # how long ZAP spiders (default 2)
 *
 * The report (HTML and JSON) lands in .data/gates/zap.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { buildCache } from "../../e2e/harness/build-hash.ts";
import { E2E, E2E_PUBLIC_ENV } from "../../e2e/harness/config.ts";
import { ACCEPTED } from "./zap-accepted.ts";

/** ZAP 2.17.1 (`ghcr.io/zaproxy/zaproxy:stable` on 2026-12-06). */
const IMAGE = "ghcr.io/zaproxy/zaproxy@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c";
const DIR = path.resolve(".data/gates/zap");
const MINUTES = process.env.ZAP_MINUTES ?? "2";
/** The harness's server as the container reaches it (Linux needs the host-gateway mapping). */
const TARGET = `http://host.docker.internal:${E2E.appPort}/`;

type Instance = { uri: string; method: string; evidence?: string };
type Alert = { alertRef: string; alert: string; riskdesc: string; instances: Instance[] };
type Report = { "@version": string; site: { alerts: Alert[] }[] };

/** A path without its locale prefix, as zap-accepted.ts writes them. */
const english = (uri: string) => new URL(uri).pathname.replace(/^\/ne(?=\/|$)/, "") || "/";

const run = await fetch(`${E2E.harnessURL}/e2e/run`, { signal: AbortSignal.timeout(3000) })
	.then((response) => response.json() as Promise<{ build?: string }>)
	.catch(() => {
		throw new Error(
			`no e2e harness answers at ${E2E.harnessURL}: run \`pnpm gates --only=G36\`, or start \`node e2e/harness/server.ts\``,
		);
	});
if (process.env.E2E_SKIP_BUILD !== "1" && run.build && run.build !== buildCache(E2E_PUBLIC_ENV).hash) {
	throw new Error(
		"the harness serves a build of older source: `pnpm gates:clean`, then start it again (or E2E_SKIP_BUILD=1)",
	);
}

rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
// The image runs as its own user (uid 1000), which must write the reports on a Linux host.
chmodSync(DIR, 0o777);

console.log(`[zap] baseline scan of ${TARGET} (spider ${MINUTES} min, then the passive rules)`);
// -I: ZAP's own exit code ignores warnings; this script judges every alert against ACCEPTED.
const scan = spawnSync(
	"docker",
	[
		"run",
		"--rm",
		"--add-host=host.docker.internal:host-gateway",
		"-v",
		`${DIR}:/zap/wrk:rw`,
		IMAGE,
		"zap-baseline.py",
		"-t",
		TARGET,
		"-m",
		MINUTES,
		"-J",
		"report.json",
		"-r",
		"report.html",
		"-I",
		"-s",
	],
	{ stdio: "inherit" },
);
if (scan.status !== 0) {
	console.error(`[zap] the scan didn't finish (exit ${scan.status ?? scan.signal})`);
	process.exit(1);
}

// learn:start judge
const report = JSON.parse(readFileSync(path.join(DIR, "report.json"), "utf8")) as Report;
const alerts = report.site.flatMap((site) => site.alerts);
const used = new Set<string>();
const refused: string[] = [];
for (const alert of alerts) {
	for (const instance of alert.instances) {
		const where = english(instance.uri);
		const accepted = ACCEPTED.find(
			(entry) =>
				entry.ref === alert.alertRef &&
				(!entry.paths || entry.paths.test(where)) &&
				(!entry.evidence || entry.evidence.test((instance.evidence ?? "").trim())),
		);
		if (accepted) used.add(accepted.ref);
		else refused.push(`${alert.alertRef} ${alert.alert} (${alert.riskdesc}): ${instance.method} ${where}`);
	}
}

console.log(`\n[zap] ZAP ${report["@version"]}: ${alerts.length} alerts, ${refused.length} findings not accepted`);
const unseen = ACCEPTED.filter((entry) => !used.has(entry.ref));
if (unseen.length > 0) {
	console.log(
		`[zap] accepted but not found this run: ${unseen.map((entry) => `${entry.ref} ${entry.alert}`).join("; ")}`,
	);
}
if (refused.length > 0) {
	console.error(
		`[zap] ${refused.length} alerts not accepted (fix the app, or add them to scripts/gates/zap-accepted.ts with the reason):`,
	);
	for (const line of [...new Set(refused)]) console.error(`  ${line}`);
	console.error(`[zap] the full report: ${path.join(DIR, "report.html")}`);
	process.exit(1);
}
console.log("[zap] every alert is accepted");
// learn:end judge
