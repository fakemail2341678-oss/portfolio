/**
 * pnpm clean: deletes the build and test leftovers that pile up in a checkout, asking for each
 * folder first (decision 0484). Every one is written again by the command that made it.
 *
 *   pnpm clean          # each leftover that is there, its size, then "Delete? [y/N]"
 *   pnpm clean --list   # print them, delete nothing
 *   pnpm clean --yes    # delete every one without asking
 *
 * Never offered: `.data/pglite` (the dev:local database), `.data/tools` (the pinned binaries),
 * `.env`, `node_modules` and `src/paraglide`. In `.data`, a folder no script writes is offered as
 * "not written by any script" and the loose logs as one item. A folder a running server or test
 * holds open can't be deleted on Windows: stop it first (`pnpm gates:clean`).
 */
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";

type Leftover = { paths: string[]; label: string; what: string };

const ROOT = path.resolve(import.meta.dirname, "..");

/** The leftovers each command writes, in the order they are offered. */
const KNOWN: Leftover[] = [
	{ paths: [".output"], label: ".output", what: "pnpm build's server and client" },
	{ paths: [".vercel/output"], label: ".vercel/output", what: "the build's Vercel output" },
	{ paths: [".nitro"], label: ".nitro", what: "Nitro's build cache" },
	{ paths: [".tanstack"], label: ".tanstack", what: "TanStack Start's temporary files" },
	{ paths: [".vinxi"], label: ".vinxi", what: "an older build's cache" },
	{ paths: ["dist"], label: "dist", what: "an older build" },
	{ paths: ["dist-ssr"], label: "dist-ssr", what: "an older build" },
	{ paths: ["node_modules/.vite"], label: "node_modules/.vite", what: "Vite's prebundled dependencies" },
	{ paths: ["storybook-static"], label: "storybook-static", what: "pnpm build-storybook" },
	{ paths: ["coverage"], label: "coverage", what: "pnpm test:coverage's report" },
	{ paths: ["test-results"], label: "test-results", what: "Playwright's traces and screenshots of failures" },
	{ paths: ["playwright-report"], label: "playwright-report", what: "Playwright's HTML report" },
	{ paths: [".stryker-tmp"], label: ".stryker-tmp", what: "pnpm test:mutation's sandbox" },
	{ paths: ["reports/mutation"], label: "reports/mutation", what: "pnpm test:mutation's report" },
	{
		paths: [".data/gates"],
		label: ".data/gates",
		what: "the gates' logs and reports; pnpm gates --failed forgets the last run",
	},
	{ paths: [".data/contracts"], label: ".data/contracts", what: "pnpm api:contracts' recordings and report" },
	{ paths: [".data/tmdb-recording"], label: ".data/tmdb-recording", what: "pnpm tmdb:record's working copy" },
	{ paths: [".data/audit"], label: ".data/audit", what: "the e2e review's UX audit, AUDIT_DIR" },
];

/** What `.data` keeps: never offered. */
const KEPT = new Set(["pglite", "tools"]);

const sizeOf = (target: string): number => {
	const stat = statSync(target, { throwIfNoEntry: false });
	if (!stat) return 0;
	if (!stat.isDirectory()) return stat.size;
	let total = 0;
	for (const entry of readdirSync(target)) total += sizeOf(path.join(target, entry));
	return total;
};

const formatSize = (bytes: number) => {
	if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} kB`;
	if (bytes < 1024 ** 3) return `${Math.round(bytes / 1024 / 1024)} MB`;
	return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
};

/** The leftovers in `.data` no script names: other folders and the loose logs. */
const strays = (): Leftover[] => {
	const dir = path.join(ROOT, ".data");
	if (!existsSync(dir)) return [];
	const named = new Set(KNOWN.flatMap((leftover) => leftover.paths));
	const found: Leftover[] = [];
	const logs: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const relative = `.data/${entry.name}`;
		if (KEPT.has(entry.name) || named.has(relative)) continue;
		if (entry.isFile() && entry.name.endsWith(".log")) logs.push(relative);
		else if (entry.isDirectory()) found.push({ paths: [relative], label: relative, what: "not written by any script" });
	}
	if (logs.length > 0) found.push({ paths: logs, label: ".data/*.log", what: `${logs.length} loose logs` });
	return found;
};

const args = process.argv.slice(2);
const unknown = args.filter((arg) => arg !== "--list" && arg !== "--yes");
if (unknown.length > 0) {
	process.stderr.write(`[clean] unknown argument: ${unknown.join(" ")}. Takes --list or --yes.\n`);
	process.exit(2);
}
const listOnly = args.includes("--list");
const yes = args.includes("--yes");

const present = [...KNOWN, ...strays()]
	.map((leftover) => ({
		...leftover,
		paths: leftover.paths.filter((each) => existsSync(path.join(ROOT, each))),
	}))
	.filter((leftover) => leftover.paths.length > 0)
	.map((leftover) => ({
		...leftover,
		size: leftover.paths.reduce((total, each) => total + sizeOf(path.join(ROOT, each)), 0),
	}));

if (present.length === 0) {
	process.stdout.write("[clean] nothing to delete.\n");
	process.exit(0);
}
const line = (leftover: (typeof present)[number]) =>
	`${leftover.label}  ${formatSize(leftover.size)}  (${leftover.what})`;
if (listOnly || (!yes && !process.stdin.isTTY)) {
	for (const leftover of present) process.stdout.write(`  ${line(leftover)}\n`);
	if (!listOnly) process.stdout.write("[clean] not a terminal: deleted nothing. Pass --yes to delete them all.\n");
	process.exit(0);
}

const prompt = yes ? undefined : createInterface({ input: process.stdin, output: process.stdout });
let freed = 0;
let failed = 0;
for (const leftover of present) {
	if (prompt) {
		const answer = await prompt.question(`${line(leftover)}. Delete? [y/N] `);
		if (!/^y(es)?$/i.test(answer.trim())) continue;
	}
	try {
		for (const each of leftover.paths) rmSync(path.join(ROOT, each), { recursive: true, force: true, maxRetries: 2 });
		freed += leftover.size;
		process.stdout.write(`  deleted ${leftover.label}\n`);
	} catch (error) {
		failed++;
		const code = (error as NodeJS.ErrnoException).code ?? "error";
		process.stdout.write(`  ✖ ${leftover.label}: ${code}. A server or test may hold it open: pnpm gates:clean\n`);
	}
}
prompt?.close();
process.stdout.write(`[clean] freed ${formatSize(freed)}.${failed > 0 ? ` ${failed} not deleted.` : ""}\n`);
process.exit(failed > 0 ? 1 : 0);
