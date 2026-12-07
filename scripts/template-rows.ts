/**
 * G26, the template rows (decisions 0163, 0175, 0399): CI's template job, locally. Each row strips
 * the demo down to one layer (or none), scaffolds features with `new:feature`, then runs typecheck,
 * check, knip, test and the migration check. Rows run one at a time in a fresh git worktree of the
 * current commit (with any uncommitted changes to tracked files), each with its own install, at a
 * short path (Windows' path limit), removed afterwards.
 *
 *   node scripts/template-rows.ts                     # every row, about 3–4 minutes each
 *   node scripts/template-rows.ts --rows=all,kharcha  # some rows ("all" keeps no layer)
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Each row's `strip-demo` flag, by its name; "all" strips every layer. */
const ROWS: Record<string, string> = {
	all: "",
	apps: "--keep-apps",
	portfolio: "--keep-portfolio",
	taskline: "--keep-taskline",
	marquee: "--keep-marquee",
	chaal: "--keep-chaal",
	kharcha: "--keep-kharcha",
};
const PRODUCTS = new Set(["taskline", "marquee", "chaal", "kharcha"]);

const asked = process.argv
	.find((arg) => arg.startsWith("--rows="))
	?.slice("--rows=".length)
	.split(",")
	.filter(Boolean);
const unknown = (asked ?? []).filter((row) => !(row in ROWS));
if (unknown.length > 0) {
	console.error(`[template] no row is called ${unknown.join(", ")}. The rows: ${Object.keys(ROWS).join(", ")}.`);
	process.exit(2);
}
const rows = asked ?? Object.keys(ROWS);

// Directly under C:\ on Windows: the checkout's own path is near the limit already.
const tree = process.platform === "win32" ? "C:\\tr" : path.join(os.tmpdir(), "template-row");
const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
// Uncommitted changes to tracked files ride along as a stash commit; a clean tree gives "".
const ref = git("stash", "create") || git("rev-parse", "HEAD");

/** CI's top-level env: without it knip can't load drizzle.config.ts. */
const CI_ENV = {
	VITE_APP_TITLE: "Start Template",
	VITE_SITE_URL: "http://localhost:3000",
	DATABASE_URL: "postgresql://ci:ci@localhost:5432/ci",
};

function removeTree() {
	spawnSync("git", ["worktree", "remove", "--force", tree], { stdio: "ignore" });
	if (existsSync(tree)) rmSync(tree, { recursive: true, force: true });
	spawnSync("git", ["worktree", "prune"], { stdio: "ignore" });
}

/** pnpm in the worktree, without a shell where possible (the Nepali titles stay intact). */
function pnpm(args: string[], env: Record<string, string> = {}): boolean {
	const pnpmJs = process.env.npm_execpath;
	const result =
		pnpmJs?.endsWith(".cjs") || pnpmJs?.endsWith(".js")
			? spawnSync(process.execPath, [pnpmJs, ...args], {
					cwd: tree,
					stdio: "inherit",
					env: { ...process.env, ...CI_ENV, ...env },
				})
			: spawnSync("pnpm", args, {
					cwd: tree,
					stdio: "inherit",
					shell: process.platform === "win32",
					env: { ...process.env, ...CI_ENV, ...env },
				});
	return result.status === 0;
}

/** A commit in the worktree; its hooks are off with core.hooksPath, never in the shared git config. */
function commit(message: string): boolean {
	const opts = { cwd: tree, stdio: "inherit" as const };
	return (
		spawnSync("git", ["add", "-A"], opts).status === 0 &&
		spawnSync(
			"git",
			[
				"-c",
				"core.hooksPath=/dev/null",
				"-c",
				"user.name=ci",
				"-c",
				"user.email=ci@example.com",
				"commit",
				"-qm",
				message,
			],
			opts,
		).status === 0
	);
}

function runRow(row: string): string | undefined {
	const keep = ROWS[row] ?? "";
	removeTree();
	execFileSync("git", ["worktree", "add", "--detach", tree, ref], { stdio: "inherit" });
	const steps: Array<[string, () => boolean]> = [
		["install", () => pnpm(["install", "--frozen-lockfile"], { CI: "true" })],
		["strip-demo", () => pnpm(["strip-demo", "--no-build", ...(keep ? [keep] : [])])],
		// new:feature refuses uncommitted changes (it restores the tree with git when it fails).
		["commit", () => commit("strip-demo")],
		[
			"new:feature ci-sample",
			() => pnpm(["new:feature", "ci-sample", "--title", "Samples", "--title-ne", "नमूनाहरू", "--no-build"]),
		],
		["commit", () => commit("new:feature ci-sample")],
		...(PRODUCTS.has(row)
			? ([
					[
						"new:feature --in",
						() =>
							pnpm([
								"new:feature",
								"ci-modules",
								"--in",
								row,
								"--title",
								"Modules",
								"--title-ne",
								"मोड्युलहरू",
								"--no-build",
							]),
					],
					["commit", () => commit("new:feature ci-modules")],
				] as Array<[string, () => boolean]>)
			: []),
		[
			"new:feature --public",
			() => pnpm(["new:feature", "ci-pages", "--title", "Pages", "--title-ne", "पृष्ठहरू", "--public", "--localized"]),
		],
		["typecheck", () => pnpm(["typecheck"])],
		["check", () => pnpm(["check"])],
		["knip", () => pnpm(["knip"])],
		["test", () => pnpm(["test"])],
		[
			"migrations match",
			() =>
				spawnSync(process.execPath, ["scripts/gates/schema-matches.ts"], {
					cwd: tree,
					stdio: "inherit",
					env: { ...process.env, ...CI_ENV },
				}).status === 0,
		],
	];
	for (const [name, step] of steps) {
		console.log(`\n[template] ${row}: ${name}`);
		if (!step()) return name;
	}
	return undefined;
}

const results: Array<{ row: string; failedAt?: string; ms: number }> = [];
try {
	for (const row of rows) {
		const started = performance.now();
		results.push({ row, failedAt: runRow(row), ms: performance.now() - started });
	}
} finally {
	removeTree();
}
console.log("\n[template] rows:");
for (const result of results) {
	console.log(
		`  ${result.row.padEnd(10)} ${result.failedAt ? `FAILED at ${result.failedAt}` : "passed"}  ${Math.round(result.ms / 1000)} s`,
	);
}
process.exit(results.some((result) => result.failedAt) ? 1 : 0);
