#!/usr/bin/env node
/**
 * `pnpm test:browsers` (G40, decision 0407): the e2e flows in Firefox and WebKit against the e2e
 * harness's production build. It sets BROWSERS, so playwright.config.ts adds the `flows-firefox` and
 * `flows-webkit` projects; other arguments go to Playwright (`--project=flows-webkit` for one
 * browser, a file or `--grep` for some flows).
 *
 * The browsers are Linux's everywhere. On Linux (CI) Playwright's own Firefox and WebKit are
 * installed and launched here (with their system libraries on CI). Elsewhere they run in
 * Playwright's Docker image, pinned by digest, behind `playwright run-server`
 * (scripts/lib/playwright-server.ts). Playwright's WebKit for Windows crashed on one client
 * navigation in five into the heavier pages, and with its JIT off still on Marquee's; its Tab also
 * skips links.
 */
import { playwright, withPlaywrightServer } from "./lib/playwright-server.ts";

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

process.exit(
	process.platform === "linux"
		? onLinux()
		: withPlaywrightServer({ container: "portfolio-g40-browsers", port: 3210, tag: "browsers" }, test),
);
