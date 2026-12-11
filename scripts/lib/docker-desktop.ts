/**
 * Docker for the scripts that need it: the gates (decision 0399) and `pnpm dev:pg` (0482). When
 * docker doesn't answer, Docker Desktop is started (Windows, macOS); whoever started it stops it
 * again, to give its memory back.
 */
import { execFileSync, spawnSync } from "node:child_process";

/** Whether the docker daemon answers (false too when the docker command isn't installed). */
export const dockerAnswers = () => spawnSync("docker", ["info"], { stdio: "ignore", timeout: 30_000 }).status === 0;

/** Starts Docker Desktop and waits until docker answers. Returns why it failed, or undefined. */
export function startDockerDesktop(prefix: string): string | undefined {
	if (process.platform !== "win32" && process.platform !== "darwin")
		return "Docker is not running (docker info failed)";
	console.log(`${prefix} starting Docker Desktop (stopped again at the end)`);
	try {
		execFileSync("docker", ["desktop", "start", "--timeout", "240"], { stdio: "inherit", timeout: 300_000 });
	} catch {
		return "Docker Desktop would not start";
	}
	return dockerAnswers() ? undefined : "Docker Desktop started, but docker info fails";
}

/** Stops Docker Desktop; call it only when this process started it. */
export function stopDockerDesktop(prefix: string) {
	console.log(`${prefix} stopping Docker Desktop (started for this run)`);
	spawnSync("docker", ["desktop", "stop"], { stdio: "inherit", timeout: 120_000 });
}
