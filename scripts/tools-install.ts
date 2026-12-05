/**
 * `pnpm tools:install`: fetches the pinned binaries some gates run (k6, gitleaks, osv-scanner) into
 * `.data/tools/`, each checked against its SHA-256 in scripts/lib/tools.ts (decision 0399). A tool
 * already there at its pinned version is skipped.
 *
 *   pnpm tools:install              # every tool
 *   pnpm tools:install k6 gitleaks  # those tools
 *   pnpm tools:install --force      # fetch again, even when installed
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { hasTool, TOOLS, TOOLS_DIR, type Tool, toolPath, toolPlatform, toolVersionFile } from "./lib/tools.ts";

const args = process.argv.slice(2);
const force = args.includes("--force");
const asked = args.filter((arg) => !arg.startsWith("--"));
const unknown = asked.filter((name) => !(name in TOOLS));
if (unknown.length > 0) {
	console.error(`[tools] no tool is called ${unknown.join(", ")}. The tools: ${Object.keys(TOOLS).join(", ")}.`);
	process.exit(2);
}
const tools = (asked.length > 0 ? asked : Object.keys(TOOLS)) as Tool[];

const platform = toolPlatform();
if (!platform) {
	console.error(
		`[tools] the tools are pinned for Windows and Linux on x64, not ${process.platform} ${process.arch}: install ${tools.join(", ")} yourself and put them in ${TOOLS_DIR}.`,
	);
	process.exit(1);
}

/** The binary inside an unpacked download, wherever the archive put it. */
function findBinary(dir: string, name: string): string | undefined {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const file = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			const found = findBinary(file, name);
			if (found) return found;
		} else if (entry.name === name) return file;
	}
	return undefined;
}

mkdirSync(TOOLS_DIR, { recursive: true });
let failed = false;
for (const tool of tools) {
	const { version } = TOOLS[tool];
	if (!force && hasTool(tool)) {
		console.log(`[tools] ${tool} ${version}: installed`);
		continue;
	}
	const download = TOOLS[tool][platform];
	const work = mkdtempSync(path.join(os.tmpdir(), `tools-${tool}-`));
	try {
		const response = await fetch(download.url, { signal: AbortSignal.timeout(300_000) });
		if (!response.ok) throw new Error(`${download.url} answered ${response.status}`);
		const bytes = Buffer.from(await response.arrayBuffer());
		const sha256 = createHash("sha256").update(bytes).digest("hex");
		if (sha256 !== download.sha256) {
			throw new Error(`the download's SHA-256 is ${sha256}, not the pinned ${download.sha256}: not installed`);
		}
		const binaryName = path.basename(toolPath(tool));
		let binary: string | undefined;
		if (download.packed === "bare") {
			binary = path.join(work, binaryName);
			writeFileSync(binary, bytes);
		} else {
			const archive = path.join(work, download.packed === "zip" ? "download.zip" : "download.tar.gz");
			writeFileSync(archive, bytes);
			const unpacked = path.join(work, "unpacked");
			mkdirSync(unpacked);
			// Windows' own tar (bsdtar) reads zip files; Git's GNU tar, first on Git Bash's PATH, does not.
			const tar =
				process.platform === "win32"
					? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe")
					: "tar";
			execFileSync(tar, ["-xf", archive, "-C", unpacked], { stdio: "inherit" });
			binary = findBinary(unpacked, binaryName);
			if (!binary) throw new Error(`no ${binaryName} in ${download.url}`);
		}
		copyFileSync(binary, toolPath(tool));
		if (process.platform !== "win32") chmodSync(toolPath(tool), 0o755);
		writeFileSync(toolVersionFile(tool), `${version}\n`);
		console.log(`[tools] ${tool} ${version}: installed in ${toolPath(tool)} (SHA-256 checked)`);
	} catch (error) {
		failed = true;
		console.error(`[tools] ${tool} ${version}: ${error instanceof Error ? error.message : String(error)}`);
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
}
process.exit(failed ? 1 : 0);
