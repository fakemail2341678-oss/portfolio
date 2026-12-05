/**
 * What some gates need running (decision 0399): the e2e harness's production server (G18–G20,
 * G23, G25 and the gates still to be built against it), and Docker. The runner starts each when the
 * first gate that needs it is reached, and stops at the end whatever it started.
 */
import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import { buildCache } from "../../e2e/harness/build-hash.ts";
import { E2E, E2E_PUBLIC_ENV } from "../../e2e/harness/config.ts";
import { stopLeftovers } from "./clean.ts";

/** Ready, or why not. */
export type Ready = { ok: true } | { ok: false; reason: string };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Stops a process and everything it started. */
function stopTree(child: ChildProcess) {
	if (child.pid === undefined || child.exitCode !== null) return;
	if (process.platform === "win32") {
		spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
	} else {
		try {
			process.kill(-child.pid, "SIGTERM");
		} catch {
			// Gone already.
		}
	}
}

// ---------------------------------------------------------------------------------------------
// The e2e harness
// ---------------------------------------------------------------------------------------------

let harness: ChildProcess | undefined;

async function answers(url: string): Promise<boolean> {
	try {
		return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok;
	} catch {
		return false;
	}
}

/**
 * An e2e server left on its port is reused (and wanted, between runs). When it was built from other
 * source than today's, the gates would test the old build: stop it first.
 */
export async function stopStaleServer() {
	let run: { build?: string } | undefined;
	try {
		run = (await (await fetch(`${E2E.harnessURL}/e2e/run`, { signal: AbortSignal.timeout(2000) })).json()) as {
			build?: string;
		};
	} catch {
		return; // Nothing is listening.
	}
	if (run.build === buildCache(E2E_PUBLIC_ENV).hash) return;
	console.log("[gates] the e2e server on the port was built from older source: stopping it, a new one will be built");
	stopLeftovers({ quiet: true, only: /e2e[\\/]harness[\\/]server\.ts|\.output[\\/]server[\\/]index\.mjs/ });
	await wait(1500);
}

/** The harness's server, up to date and answering: reused when one is, started (and built) when not. */
export async function ensureHarness(): Promise<Ready> {
	await stopStaleServer();
	if (await answers(`${E2E.baseURL}/health`)) return { ok: true };
	console.log("[gates] starting the e2e harness (it builds first when the source changed)");
	const child = spawn(process.execPath, ["e2e/harness/server.ts"], {
		stdio: ["ignore", "ignore", "inherit"],
		detached: process.platform !== "win32",
	});
	harness = child;
	// Its own timeout is Playwright's: five minutes, the build included.
	const deadline = Date.now() + 300_000;
	while (Date.now() < deadline) {
		if (child.exitCode !== null) return { ok: false, reason: `the e2e harness stopped (exit ${child.exitCode})` };
		if (await answers(`${E2E.baseURL}/health`)) return { ok: true };
		await wait(2000);
	}
	stopTree(child);
	harness = undefined;
	return { ok: false, reason: "the e2e harness did not answer within five minutes" };
}

/** Stops the harness if this run started it. */
export function stopHarness() {
	if (harness) stopTree(harness);
	harness = undefined;
}

// ---------------------------------------------------------------------------------------------
// Docker
// ---------------------------------------------------------------------------------------------

let startedDocker = false;

const dockerAnswers = () => spawnSync("docker", ["info"], { stdio: "ignore", timeout: 30_000 }).status === 0;

/** Docker, answering: Docker Desktop is started when it isn't (Windows, macOS). */
export function ensureDocker(): Ready {
	if (dockerAnswers()) return { ok: true };
	if (process.platform !== "win32" && process.platform !== "darwin") {
		return { ok: false, reason: "Docker is not running (docker info failed)" };
	}
	console.log("[gates] starting Docker Desktop (stopped again at the end)");
	try {
		execFileSync("docker", ["desktop", "start", "--timeout", "240"], { stdio: "inherit", timeout: 300_000 });
	} catch {
		return { ok: false, reason: "Docker Desktop would not start" };
	}
	if (!dockerAnswers()) return { ok: false, reason: "Docker Desktop started, but docker info fails" };
	startedDocker = true;
	return { ok: true };
}

/** Stops Docker Desktop if this run started it, to give its memory back. */
export function stopDocker() {
	if (!startedDocker) return;
	console.log("[gates] stopping Docker Desktop (this run started it)");
	spawnSync("docker", ["desktop", "stop"], { stdio: "inherit", timeout: 120_000 });
	startedDocker = false;
}
