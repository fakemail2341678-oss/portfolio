#!/usr/bin/env node
/**
 * `pnpm portfolio:screens [<id>…]` (decision 0342): takes the products' screenshots that the
 * portfolio's case studies show, from the e2e harness's production build, in en/ne × light/dark,
 * and writes them to public/portfolio/screens/<id>/<locale>-<theme>-<width>.webp. The list is
 * e2e/screens/portfolio-screens.spec.ts; ids narrow it (`pnpm portfolio:screens taskline-board`).
 * Run it again after a product's pages change, and commit the files.
 *
 * `pnpm portfolio:og [<page>…]` (decision 0343) runs e2e/screens/portfolio-og.spec.ts instead:
 * the pages' social cards, public/portfolio/og/<page>/<locale>.png. Run it again after the
 * owner's content or the art changes. It also renders the home card at 1280 × 640 as
 * .github/readme/social-preview.png, the repository's social preview (decision 0475).
 *
 * `pnpm portfolio:screens --gif` (decision 0475) runs e2e/screens/tour/readme-tour.spec.ts: the README's
 * tour, .github/readme/habits-tour.gif. Run it again after Habits or the apps' header change.
 */
import { spawnSync } from "node:child_process";

/** The other specs, by the flag that runs one in place of the screens. */
const OTHERS: Readonly<Record<string, string>> = {
	"--og": "e2e/screens/portfolio-og.spec.ts",
	"--gif": "e2e/screens/tour/readme-tour.spec.ts", // @apps
};
const ids = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
// Quoted: on Windows the command runs through cmd.exe, where a bare `|` is a pipe.
const grep = ids.length > 0 ? ["--grep", `"${ids.join("|")}"`] : [];
const flag = process.argv.find((arg) => Object.hasOwn(OTHERS, arg));
const spec = (flag && OTHERS[flag]) || "e2e/screens/portfolio-screens.spec.ts";

const result = spawnSync("pnpm", ["exec", "playwright", "test", spec, "--project=screens", ...grep], {
	stdio: "inherit",
	shell: process.platform === "win32",
	env: { ...process.env, PORTFOLIO_SCREENS: "1" },
});
process.exit(result.status ?? 1);
