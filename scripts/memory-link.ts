/**
 * pnpm memory:link: points Claude Code's memory for this checkout at `.claude/memory/`, the copy
 * the repository keeps, so the owner's memories come with every clone (decision 0485).
 *
 * Claude Code keeps a project's memory in `<config>/projects/<slug>/memory/`: `<config>` is
 * `CLAUDE_CONFIG_DIR` or `~/.claude`, the slug is the checkout's path with every character but a
 * letter or digit turned into "-" (`C:\portfolio-ak` is `C--portfolio-ak`). This
 * replaces that folder with a link to `.claude/memory/` (a junction on Windows, which needs no
 * Developer Mode; a symbolic link elsewhere), so what Claude reads and writes there is the
 * repository's copy, committed with the work.
 *
 *   pnpm memory:link           # link it; safe to rerun
 *   pnpm memory:link --check   # say whether it is linked, change nothing
 *
 * A memory folder that is already there is merged first: a file the repository lacks is copied in,
 * a file both have keeps the repository's version, and the old folder is kept beside it as
 * `memory.bak-<time>` (each file that differed is listed). Run it once per machine and per
 * `CLAUDE_CONFIG_DIR`; for Claude accounts that share one `projects` folder, once is enough.
 */
import {
	closeSync,
	existsSync,
	fstatSync,
	lstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	realpathSync,
	renameSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SOURCE = path.join(ROOT, ".claude", "memory");
const config = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
const target = path.join(config, "projects", ROOT.replace(/[^a-zA-Z0-9]/g, "-"), "memory");

const args = process.argv.slice(2);
const unknown = args.filter((arg) => arg !== "--check");
if (unknown.length > 0) {
	process.stderr.write(`[memory:link] unknown argument: ${unknown.join(" ")}. Takes only --check.\n`);
	process.exit(2);
}
if (!existsSync(SOURCE)) {
	process.stderr.write(`[memory:link] ${SOURCE} is missing: pull the repository first.\n`);
	process.exit(1);
}

const linked = () => {
	const stat = lstatSync(target, { throwIfNoEntry: false });
	return Boolean(stat?.isSymbolicLink()) && existsSync(target) && realpathSync(target) === realpathSync(SOURCE);
};

if (linked()) {
	process.stdout.write(`[memory:link] linked: ${target} -> .claude/memory\n`);
	process.exit(0);
}
if (args.includes("--check")) {
	process.stdout.write(`[memory:link] not linked: ${target}. Run pnpm memory:link.\n`);
	process.exit(1);
}

const stat = lstatSync(target, { throwIfNoEntry: false });
if (stat?.isDirectory() && !stat.isSymbolicLink()) {
	const differs: string[] = [];
	for (const name of readdirSync(target)) {
		// One open file is checked and read, and the copy is written only if absent (`wx`): nothing can
		// change between a check and the read or the write.
		const fd = openSync(path.join(target, name), "r");
		let content: Buffer;
		try {
			if (!fstatSync(fd).isFile()) continue;
			content = readFileSync(fd);
		} finally {
			closeSync(fd);
		}
		const to = path.join(SOURCE, name);
		try {
			writeFileSync(to, content, { flag: "wx" });
			process.stdout.write(`  copied ${name} into .claude/memory\n`);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
			if (!content.equals(readFileSync(to))) differs.push(name);
		}
	}
	const backup = `${target}.bak-${new Date().toISOString().replace(/[:.]/g, "-")}`;
	renameSync(target, backup);
	process.stdout.write(`  kept the old folder as ${backup}\n`);
	for (const name of differs) process.stdout.write(`  ! ${name} differed: the repository's version is used\n`);
} else if (stat) {
	process.stderr.write(`[memory:link] ${target} is a link to somewhere else or a file: move it away first.\n`);
	process.exit(1);
}

mkdirSync(path.dirname(target), { recursive: true });
symlinkSync(SOURCE, target, "junction");
process.stdout.write(`[memory:link] linked: ${target} -> .claude/memory\n`);
