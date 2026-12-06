#!/usr/bin/env node
/**
 * `pnpm test:visual` (Part 9 Task 123a, decisions 0352 and 0410): the visual snapshots of
 * e2e/visual/visual.spec.ts against the e2e harness's production build. Other arguments go to
 * Playwright (`--update-snapshots` after an intended change, `--repeat-each=3` to check they are
 * stable).
 *
 * Without `--linux` (G23) the installed Chrome takes them as `-visual-win32` images (VISUAL, the
 * `visual` project). With `--linux` (G43) Chromium in Playwright's Docker image takes them as
 * `-visual-linux` images on every machine (VISUAL_LINUX, the `visual-linux` project), so CI and a
 * Windows laptop compare one set of pictures.
 */
import { playwright, withPlaywrightServer } from "./lib/playwright-server.ts";

const linux = process.argv.includes("--linux");
const args = process.argv.slice(2).filter((arg) => arg !== "--linux");
const test = (env: NodeJS.ProcessEnv) =>
	playwright(["test", `--project=${linux ? "visual-linux" : "visual"}`, ...args], {
		...process.env,
		...env,
		...(linux ? { VISUAL_LINUX: "1" } : { VISUAL: "1" }),
	});

process.exit(
	linux ? withPlaywrightServer({ container: "portfolio-g43-visual", port: 3211, tag: "visual" }, test) : test({}),
);
