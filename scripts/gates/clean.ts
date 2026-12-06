/**
 * `pnpm gates:clean` (scripts/gates.ts --clean): stops what a killed gates run left behind, by
 * each process's command line. Never the user's own browser: a Chrome counts only with Playwright's
 * throwaway profile.
 */
import { execFileSync } from "node:child_process";

type Running = { pid: number; parent: number; command: string };

function processes(): Running[] {
	if (process.platform === "win32") {
		const script =
			"$ProgressPreference = 'SilentlyContinue'; Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CommandLine | ForEach-Object { '' + $_.ProcessId + ' ' + $_.ParentProcessId + ' ' + $_.CommandLine }";
		const out = execFileSync(
			"powershell.exe",
			["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")],
			{ encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] },
		);
		return out.split(/\r?\n/).flatMap((line) => {
			const match = /^(\d+) (\d+) (.*)$/.exec(line);
			return match ? [{ pid: Number(match[1]), parent: Number(match[2]), command: match[3] ?? "" }] : [];
		});
	}
	const out = execFileSync("ps", ["-eo", "pid=,ppid=,args="], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
	return out.split("\n").flatMap((line) => {
		const match = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
		return match ? [{ pid: Number(match[1]), parent: Number(match[2]), command: match[3] ?? "" }] : [];
	});
}

/** What a test run starts, by its command line. A browser counts only with Playwright's throwaway profile. */
const LEFTOVERS: Array<[name: string, pattern: RegExp]> = [
	// pnpm's shim quotes each argument (`…\playwright\cli.js" "test"`), the runner's own spawn doesn't.
	["the Playwright runner", /playwright[\\/](test[\\/])?cli\.js"?\s+"?test\b/],
	["a Playwright worker", /playwright[\\/]lib[\\/]worker[\\/]workerProcessEntry/],
	["the e2e harness", /e2e[\\/]harness[\\/]server\.ts/],
	["the e2e server", /\.output[\\/]server[\\/]index\.mjs/],
	["Vitest", /vitest[\\/](vitest\.mjs|dist[\\/])/],
	["the story tests", /scripts[\\/]test-storybook\.ts/],
	["a Storybook build", /storybook[\\/].*(bin|dist)[\\/].* build/],
	["Stryker", /stryker[\\/].*(bin|dist)[\\/]/],
	["k6", /[\\/]\.data[\\/]tools[\\/]k6(\.exe)?/],
	["another gates run", /scripts[\\/]gates\.ts/],
	["an automated browser", /playwright_chromiumdev_profile/],
];

/** Stops every leftover (or those whose command line matches `only`) and returns how many kinds it stopped. */
export function stopLeftovers({ quiet = false, only }: { quiet?: boolean; only?: RegExp } = {}): number {
	const all = processes();
	const byPid = new Map(all.map((each) => [each.pid, each]));
	// This command, and whatever started it, are not leftovers.
	const mine = new Set<number>();
	for (let pid: number | undefined = process.pid; pid && !mine.has(pid); pid = byPid.get(pid)?.parent) mine.add(pid);
	const stopped: Record<string, number> = {};
	for (const each of all) {
		if (mine.has(each.pid)) continue;
		const kind = LEFTOVERS.find(([, pattern]) => pattern.test(each.command));
		if (!kind || (only && !only.test(each.command))) continue;
		try {
			process.kill(each.pid, "SIGKILL");
			stopped[kind[0]] = (stopped[kind[0]] ?? 0) + 1;
		} catch {
			// Gone already (its parent was stopped a moment ago).
		}
	}
	const names = Object.entries(stopped).map(([name, count]) => (count > 1 ? `${name} ×${count}` : name));
	if (!quiet)
		console.log(names.length > 0 ? `[gates] stopped: ${names.join(", ")}` : "[gates] nothing was left running");
	return names.length;
}
