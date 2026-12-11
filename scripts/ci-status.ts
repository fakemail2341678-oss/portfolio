/**
 * pnpm ci:status: the last run of each GitHub Actions workflow, and for a failed run each failed job
 * with the step it failed at, through the GitHub CLI (`gh`, signed in with `gh auth login`).
 *
 *   pnpm ci:status                 # every workflow's last run, on any branch
 *   pnpm ci:status --branch=main   # the last run on that branch
 *
 * A workflow that never ran (on that branch) says so. Exits with 1 when a last run failed, so a
 * script can wait on it. Read-only: it starts, cancels and reruns nothing.
 */
import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

type Workflow = { id: number; name: string; path: string; state: string };
type Run = {
	databaseId: number;
	status: string;
	conclusion: string;
	headBranch: string;
	headSha: string;
	event: string;
	createdAt: string;
	url: string;
	displayTitle: string;
};
type Step = { name: string; number: number; conclusion: string };
type Job = { name: string; conclusion: string; url: string; steps: Step[] };

const FAILED = new Set(["failure", "timed_out", "startup_failure"]);

const branchArg = process.argv.find((arg) => arg.startsWith("--branch="));
const branch = branchArg?.slice("--branch=".length);
const unknown = process.argv.slice(2).filter((arg) => !arg.startsWith("--branch="));
if (unknown.length > 0) {
	process.stderr.write(`[ci:status] unknown argument: ${unknown.join(" ")}. Takes only --branch=<name>.\n`);
	process.exit(2);
}

const gh = async <T>(args: string[]): Promise<T> => {
	const { stdout } = await run("gh", args, { maxBuffer: 16 * 1024 * 1024, windowsHide: true });
	return JSON.parse(stdout) as T;
};

const auth = spawnSync("gh", ["auth", "status"], { encoding: "utf8", windowsHide: true });
if (auth.error || auth.status !== 0) {
	process.stderr.write(
		auth.error
			? "[ci:status] the GitHub CLI isn't installed: https://cli.github.com, then `gh auth login`.\n"
			: "[ci:status] the GitHub CLI isn't signed in: run `gh auth login`.\n",
	);
	process.exit(2);
}

const ago = (iso: string) => {
	const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
	if (minutes < 60) return `${minutes} min ago`;
	const hours = Math.round(minutes / 60);
	return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
};

const outcome = (last: Run) => (last.status === "completed" ? last.conclusion || "completed" : last.status);

const workflows = (await gh<Workflow[]>(["workflow", "list", "--all", "--json", "id,name,path,state"])).sort((a, b) =>
	a.path.localeCompare(b.path),
);
const lasts = await Promise.all(
	workflows.map(async (workflow) => {
		const runs = await gh<Run[]>([
			"run",
			"list",
			"--workflow",
			String(workflow.id),
			"--limit",
			"1",
			...(branch ? ["--branch", branch] : []),
			"--json",
			"databaseId,status,conclusion,headBranch,headSha,event,createdAt,url,displayTitle",
		]);
		const last = runs[0];
		const jobs =
			last && FAILED.has(last.conclusion)
				? (await gh<{ jobs: Job[] }>(["run", "view", String(last.databaseId), "--json", "jobs"])).jobs
				: [];
		return { workflow, last, jobs };
	}),
);

let failed = 0;
const width = Math.max(...workflows.map((workflow) => workflow.name.length));
for (const { workflow, last, jobs } of lasts) {
	const name = workflow.name.padEnd(width);
	const disabled = workflow.state === "active" ? "" : ` (${workflow.state.replaceAll("_", " ")})`;
	if (!last) {
		process.stdout.write(`  ${name}  never ran${branch ? ` on ${branch}` : ""}${disabled}\n`);
		continue;
	}
	const result = outcome(last);
	const mark = FAILED.has(last.conclusion) ? "✖" : last.conclusion === "success" ? "✔" : "·";
	process.stdout.write(
		`${mark} ${name}  ${result.padEnd(11)} ${ago(last.createdAt).padEnd(12)} ${last.event} on ${last.headBranch} ${last.headSha.slice(0, 7)}${disabled}\n`,
	);
	if (!FAILED.has(last.conclusion)) continue;
	failed++;
	process.stdout.write(`    ${last.displayTitle}\n    ${last.url}\n`);
	for (const job of jobs.filter((each) => FAILED.has(each.conclusion))) {
		const step = job.steps.find((each) => FAILED.has(each.conclusion));
		process.stdout.write(
			`    job "${job.name}": ${step ? `step ${step.number} "${step.name}"` : "no step failed (set-up or a timeout)"}\n`,
		);
	}
	process.stdout.write(`    the log: gh run view ${last.databaseId} --log-failed\n`);
}
if (failed > 0) process.stdout.write(`\n${failed} workflow${failed === 1 ? "'s" : "s'"} last run failed.\n`);
process.exit(failed > 0 ? 1 : 0);
