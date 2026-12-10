/**
 * Playwright's browsers in its Linux Docker image, behind `playwright run-server` (decisions 0407,
 * 0410). The tests stay on this machine; the browsers reach the e2e harness on localhost through
 * Playwright's tunnel (`exposeNetwork: <loopback>`). G40 (Firefox and WebKit off Linux) and G43
 * (the Linux visual snapshots, on every machine) run their browsers here.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** The image's Playwright must be the one installed: the client and the server speak one protocol. */
const VERSION = "1.65.2";
const IMAGE = "mcr.microsoft.com/playwright@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5";

/** Playwright's command line, run by this Node with no shell between: a --grep's | stays a regex. */
export const playwright = (args: string[], env: NodeJS.ProcessEnv = process.env) =>
	spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", ...args], { stdio: "inherit", env }).status ?? 1;

const docker = (args: string[]) => spawnSync("docker", args, { encoding: "utf8" });

/** Waits for the server's "Listening on" line; false when the container stopped or a minute passed. */
function serverListening(container: string): boolean {
	const until = Date.now() + 60_000;
	while (Date.now() < until) {
		const logs = docker(["logs", container]);
		if (logs.status !== 0) return false;
		if (`${logs.stdout}${logs.stderr}`.includes("Listening on")) return true;
		Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
	}
	return false;
}

// learn:start server
/**
 * Starts the image's Playwright server as `container` on `port`, runs `test` with the environment
 * that sends Playwright's browsers there, and removes the container. `tag` prefixes the messages.
 */
export function withPlaywrightServer(
	{ container, port, tag }: { container: string; port: number; tag: string },
	test: (env: NodeJS.ProcessEnv) => number,
): number {
	const installed = JSON.parse(readFileSync("node_modules/@playwright/test/package.json", "utf8")).version;
	if (installed !== VERSION) {
		console.error(
			`[${tag}] @playwright/test is ${installed}; scripts/lib/playwright-server.ts pins ${VERSION}'s image.`,
		);
		console.error(`[${tag}] Pull mcr.microsoft.com/playwright:v<version>-noble and put its digest and version there.`);
		return 1;
	}
	docker(["rm", "-f", container]);
	const started = docker([
		"run",
		"-d",
		"--rm",
		"--init",
		"--name",
		container,
		"-p",
		`127.0.0.1:${port}:${port}`,
		"--user",
		"pwuser",
		"--workdir",
		"/home/pwuser",
		IMAGE,
		"/bin/sh",
		"-c",
		`npx -y playwright@${VERSION} run-server --port ${port} --host 0.0.0.0`,
	]);
	if (started.status !== 0) {
		console.error(`[${tag}] the browsers' container didn't start (is Docker running?): ${started.stderr.trim()}`);
		return 1;
	}
	try {
		if (!serverListening(container)) {
			console.error(
				`[${tag}] Playwright's server in the container didn't answer:\n${docker(["logs", container]).stdout}`,
			);
			return 1;
		}
		console.log(`[${tag}] browsers in ${IMAGE.split("@")[0]} ${VERSION}, on ws://127.0.0.1:${port}/`);
		return test({
			PW_TEST_CONNECT_WS_ENDPOINT: `ws://127.0.0.1:${port}/`,
			PW_TEST_CONNECT_EXPOSE_NETWORK: "<loopback>",
		});
	} finally {
		docker(["rm", "-f", container]);
	}
}

// learn:end server
