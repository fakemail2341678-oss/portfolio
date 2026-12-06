#!/usr/bin/env node
/**
 * `pnpm test:browsers` (G40, decision 0407): the e2e flows in Firefox and WebKit against the e2e
 * harness's production build. It sets BROWSERS, so playwright.config.ts adds the `flows-firefox` and
 * `flows-webkit` projects; other arguments go to Playwright (`--project=flows-webkit` for one
 * browser, a file or `--grep` for some flows).
 *
 * The browsers are Linux's everywhere. On Linux (CI) Playwright's own Firefox and WebKit are
 * installed and launched here (with their system libraries on CI). Elsewhere they run in
 * Playwright's Docker image, pinned by digest, behind `playwright run-server`; the tests stay on
 * this machine and the browsers reach the harness on localhost through Playwright's tunnel
 * (`exposeNetwork: <loopback>`). Playwright's WebKit for Windows crashed on one client navigation
 * in five into the heavier pages, and with its JIT off still on Marquee's; its Tab also skips links.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** The image's Playwright must be the one installed: the client and the server speak one protocol. */
const VERSION = "1.65.2";
const IMAGE = "mcr.microsoft.com/playwright@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5";
const CONTAINER = "portfolio-g40-browsers";
const PORT = 3210;
/** Playwright's command line, run by this Node with no shell between: a --grep's | stays a regex. */
const playwright = (args: string[], env: NodeJS.ProcessEnv = process.env) =>
	spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", ...args], { stdio: "inherit", env }).status ?? 1;
const docker = (args: string[]) => spawnSync("docker", args, { encoding: "utf8" });

const args = process.argv.slice(2);
const projects = args.some((arg) => arg.startsWith("--project"))
	? []
	: ["--project=flows-firefox", "--project=flows-webkit"];
const test = (env: NodeJS.ProcessEnv) =>
	playwright(["test", ...projects, ...args], { ...process.env, ...env, BROWSERS: "1" });

function onLinux(): number {
	const deps = process.env.CI ? ["--with-deps"] : [];
	const installed = playwright(["install", ...deps, "firefox", "webkit"]);
	return installed === 0 ? test({}) : installed;
}

/** Waits for the server's "Listening on" line; false when the container stopped or a minute passed. */
function serverListening(): boolean {
	const until = Date.now() + 60_000;
	while (Date.now() < until) {
		const logs = docker(["logs", CONTAINER]);
		if (logs.status !== 0) return false;
		if (`${logs.stdout}${logs.stderr}`.includes("Listening on")) return true;
		Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
	}
	return false;
}

function inDocker(): number {
	const installed = JSON.parse(readFileSync("node_modules/@playwright/test/package.json", "utf8")).version;
	if (installed !== VERSION) {
		console.error(`[browsers] @playwright/test is ${installed}; scripts/test-browsers.ts pins ${VERSION}'s image.`);
		console.error(
			"[browsers] Pull mcr.microsoft.com/playwright:v<version>-noble and put its digest and version there.",
		);
		return 1;
	}
	docker(["rm", "-f", CONTAINER]);
	const started = docker([
		"run",
		"-d",
		"--rm",
		"--init",
		"--name",
		CONTAINER,
		"-p",
		`127.0.0.1:${PORT}:${PORT}`,
		"--user",
		"pwuser",
		"--workdir",
		"/home/pwuser",
		IMAGE,
		"/bin/sh",
		"-c",
		`npx -y playwright@${VERSION} run-server --port ${PORT} --host 0.0.0.0`,
	]);
	if (started.status !== 0) {
		console.error(`[browsers] the browsers' container didn't start (is Docker running?): ${started.stderr.trim()}`);
		return 1;
	}
	try {
		if (!serverListening()) {
			console.error(
				`[browsers] Playwright's server in the container didn't answer:\n${docker(["logs", CONTAINER]).stdout}`,
			);
			return 1;
		}
		console.log(`[browsers] Firefox and WebKit in ${IMAGE.split("@")[0]} ${VERSION}, on ws://127.0.0.1:${PORT}/`);
		return test({
			PW_TEST_CONNECT_WS_ENDPOINT: `ws://127.0.0.1:${PORT}/`,
			PW_TEST_CONNECT_EXPOSE_NETWORK: "<loopback>",
		});
	} finally {
		docker(["rm", "-f", CONTAINER]);
	}
}

process.exit(process.platform === "linux" ? onLinux() : inDocker());
