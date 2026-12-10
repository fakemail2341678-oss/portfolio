/**
 * G37: Semgrep's code scan (TypeScript, React, Node, OWASP top ten, secrets) from Semgrep's Docker
 * image pinned by digest (decision 0406). The files git tracks (and new ones it doesn't ignore) go
 * into the container as a tar on stdin: a bind mount of the checkout walks node_modules and .data
 * over Docker Desktop's file share and takes over ten minutes. Paths that never ship are left out in
 * .semgrepignore, and rules that judge nothing here in EXCLUDED, each with its reason. A finding is
 * fixed, or suppressed on the line above it with `// nosemgrep: <rule-id> -- <reason>` (a
 * suppression without a reason fails). A rule that times out on a file fails too: it checked nothing.
 *
 *   node scripts/gates/semgrep.ts    # Docker must be up (`pnpm gates --only=G37` starts it)
 *
 * The JSON report lands in .data/gates/semgrep.
 */
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Semgrep 1.187.0 (`semgrep/semgrep:latest` on 2026-12-06). */
const IMAGE = "semgrep/semgrep@sha256:0c8dfa7aa1ca8c50233ec9110e8cd88d139dedd603d56507493f74c6f4b3e062";
/** The registry's rule packs, fetched by the container at each run. */
const PACKS = ["p/typescript", "p/react", "p/nodejsscan", "p/owasp-top-ten", "p/secrets"];
/** Rules left out of every run, with the reason. */
const EXCLUDED: Record<string, string> = {
	"ajinabraham.njsscan.dos.regex_dos.regex_dos":
		"flags every regex tested against a variable without judging the pattern; the app's patterns are literals",
	// Taint rules whose sources are Express's req and res: the app has no Express (TanStack Start's
	// handlers take a Request), and each runs past a minute on the larger Lichess and Zod schema files.
	"ajinabraham.njsscan.xss.xss_node.express_xss": "Express-only: its sources are req and res",
	"ajinabraham.njsscan.ssrf.ssrf_node.node_ssrf": "Express-only: its sources are req and res",
	"ajinabraham.njsscan.dos.regex_injection.regex_injection_dos": "Express-only: its sources are req and res",
};
/** Seconds a rule may take on one file: njsscan's taint rules take 30-60 on the Lichess schemas (default 5). */
const TIMEOUT = 90;
const DIR = path.resolve(".data/gates/semgrep");
const REPORT = path.join(DIR, "report.json");

type Finding = {
	check_id: string;
	path: string;
	start: { line: number };
	extra: { message: string; severity: string };
};
type ScanError = { level: string; type: string | string[]; message?: string; path?: string };
type Report = { version: string; results: Finding[]; errors: ScanError[] };

mkdirSync(DIR, { recursive: true });

// Every file git would commit, as it is on disk now.
const listed = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
	encoding: "utf8",
	maxBuffer: 64 * 1024 * 1024,
});
if (listed.status !== 0) throw new Error(`git ls-files failed: ${listed.stderr}`);
const files = listed.stdout.split("\0").filter((file) => file && existsSync(file));

// learn:start suppress
// A suppression says why: `// nosemgrep: <rule-id> -- <reason>`.
const bare: string[] = [];
for (const file of files) {
	if (!/\.(ts|tsx|js|mjs|cjs|jsx)$/.test(file)) continue;
	readFileSync(file, "utf8")
		.split("\n")
		.forEach((line, index) => {
			if (/(\/\/|\/\*)\s*nosemgrep/.test(line) && !/nosemgrep: \S+ -- \S/.test(line)) {
				bare.push(`${file}:${index + 1}`);
			}
		});
}
// learn:end suppress

const list = path.join(DIR, "files.txt");
const archive = path.join(DIR, "files.tar");
writeFileSync(list, files.join("\n"));
// Windows' own tar (bsdtar); Git's GNU tar, first on Git Bash's PATH, reads C: as a remote host.
const tar =
	process.platform === "win32" ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
const packed = spawnSync(tar, ["-cf", archive, "-T", list], { stdio: "inherit" });
if (packed.status !== 0) {
	console.error(`[semgrep] tar failed (exit ${packed.status})`);
	process.exit(1);
}

console.log(`[semgrep] scanning ${files.length} files with ${PACKS.join(", ")}`);
const scan = [
	"mkdir -p /src && tar -xf - -C /src && cd /src &&",
	`semgrep scan --metrics=off --disable-version-check --json --quiet --timeout ${TIMEOUT}`,
	...PACKS.map((pack) => `--config ${pack}`),
	...Object.keys(EXCLUDED).map((rule) => `--exclude-rule ${rule}`),
].join(" ");
const input = openSync(archive, "r");
const docker = spawnSync("docker", ["run", "--rm", "-i", IMAGE, "sh", "-c", scan], {
	stdio: [input, "pipe", "inherit"],
	encoding: "utf8",
	maxBuffer: 256 * 1024 * 1024,
});
closeSync(input);
const out = docker.stdout ?? "";
writeFileSync(REPORT, out);
let report: Report;
try {
	report = JSON.parse(out) as Report;
} catch {
	console.error(`[semgrep] the scan didn't finish (exit ${docker.status ?? docker.signal}); no JSON report`);
	process.exit(1);
}

// learn:start verdict
const kind = (error: ScanError) => (Array.isArray(error.type) ? error.type[0] : error.type);
// Semgrep's parsers skip a construct they don't know (a GitHub expression inside a shell snippet);
// the rest of the file is still scanned, so those are notes. Anything else left a file unchecked.
const partial = report.errors.filter((error) => kind(error) === "PartialParsing");
const failed = report.errors.filter((error) => kind(error) !== "PartialParsing");

console.log(`[semgrep] Semgrep ${report.version}: ${report.results.length} findings, ${failed.length} errors`);
for (const error of partial) console.log(`  note: ${error.path ?? ""} parsed in part`);
for (const error of failed) console.error(`  error (${kind(error)}): ${error.path ?? ""} ${error.message ?? ""}`);
for (const finding of report.results) {
	console.error(
		`  ${finding.path}:${finding.start.line} ${finding.check_id} (${finding.extra.severity}): ${finding.extra.message.split("\n")[0]}`,
	);
}
for (const where of bare) console.error(`  ${where}: a nosemgrep comment without \`-- <reason>\``);
if (report.results.length > 0 || failed.length > 0 || bare.length > 0) {
	console.error(
		`[semgrep] fix each finding, or suppress it on the line above with \`// nosemgrep: <rule-id> -- <reason>\`; the report: ${REPORT}`,
	);
	process.exit(1);
}
console.log("[semgrep] no findings");
// learn:end verdict
