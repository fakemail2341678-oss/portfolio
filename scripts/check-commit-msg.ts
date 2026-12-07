/**
 * Recipe (docs/guides/recipes.md, "Changelog"; decision 0150): checks that a
 * commit message follows Conventional Commits, so a changelog can be generated
 * from history. Not on by default; turn it on in lefthook.yml:
 *
 *   commit-msg:
 *     commands:
 *       conventional:
 *         run: node scripts/check-commit-msg.ts {1}
 *
 *   node scripts/check-commit-msg.ts .git/COMMIT_EDITMSG
 *   node scripts/check-commit-msg.ts --unpushed       # G9: the commits not pushed yet (or the last one)
 *   node scripts/check-commit-msg.ts --range=a..b     # G9 in CI: the commits of a push or pull request
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** The Conventional Commits types a commit message may start with. */
export const COMMIT_TYPES = [
	"feat",
	"fix",
	"docs",
	"style",
	"refactor",
	"perf",
	"test",
	"build",
	"ci",
	"chore",
	"revert",
];

const HEADER = new RegExp(`^(?:${COMMIT_TYPES.join("|")})(?:\\([a-z0-9-]+\\))?!?: \\S.{0,99}$`);
/** Merges, reverts and fixups that git writes itself are let through. */
const GENERATED = /^(?:Merge |Revert "|fixup! |squash! )/;

/** null when the message is fine, otherwise why it isn't. */
export function checkCommitMessage(message: string): string | null {
	// \r too: an editor on Windows saves the message with CRLF line ends.
	const header = message.split(/\r?\n/).find((line) => line.trim() !== "" && !line.startsWith("#")) ?? "";
	if (GENERATED.test(header)) return null;
	if (HEADER.test(header)) return null;
	return `"${header}" isn't a Conventional Commit: <type>(<scope>)?: <summary>, type one of ${COMMIT_TYPES.join(", ")} (up to 100 characters).`;
}

/** The commits a range names (`a..b`), or the ones not pushed yet (the last one when all are). */
function commitsOf(range: string | undefined): string[] {
	const revs = (rangeArg: string) =>
		execFileSync("git", ["rev-list", "--no-merges", rangeArg], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
	if (range) return revs(range);
	let unpushed: string[] = [];
	try {
		unpushed = revs("@{upstream}..HEAD");
	} catch {
		// No upstream: the last commit alone.
	}
	return unpushed.length > 0 ? unpushed : revs("-1");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
	const arg = process.argv[2];
	// G9 (scripts/gates/registry.ts): every commit of a range, or the ones not pushed yet.
	if (arg === "--unpushed" || arg?.startsWith("--range=")) {
		const commits = commitsOf(arg.startsWith("--range=") ? arg.slice("--range=".length) : undefined);
		const problems = commits.flatMap((commit) => {
			const problem = checkCommitMessage(
				execFileSync("git", ["log", "-1", "--format=%B", commit], { encoding: "utf8" }),
			);
			return problem ? [`${commit.slice(0, 7)}: ${problem}`] : [];
		});
		for (const problem of problems) console.error(problem);
		if (problems.length === 0) console.log(`[commits] ${commits.length} commit message(s) follow Conventional Commits`);
		process.exit(problems.length > 0 ? 1 : 0);
	}
	const file = arg;
	if (!file) {
		console.error("usage: node scripts/check-commit-msg.ts <message file> | --unpushed | --range=<a..b>");
		process.exit(2);
	}
	const problem = checkCommitMessage(readFileSync(file, "utf8"));
	if (problem) {
		console.error(problem);
		process.exit(1);
	}
}
