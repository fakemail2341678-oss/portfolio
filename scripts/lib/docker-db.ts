/**
 * `pnpm dev:pg`'s database (decision 0482): Postgres 17, the major Coolify and CI's e2e run, in a
 * Docker container on 127.0.0.1:DEV_PG_PORT (default 54321), its data in the named volume
 * `portfolio-dev-pg`. Fsync stays on (the data is kept, unlike G34's throwaway database) and the
 * container gets at most 512 MB.
 *
 * Every start applies new migrations; a database without the admin is seeded as `dev:local`'s
 * first start is (`prepareLocalData`). The container is removed when it stops, the volume keeps the
 * data: `docker volume rm portfolio-dev-pg` starts over. Docker Desktop is started when docker
 * doesn't answer, and stopped again with the container.
 */
import { spawnSync } from "node:child_process";
import pg from "pg";
import { E2E } from "../../e2e/harness/config.ts";
import { dockerAnswers, startDockerDesktop, stopDockerDesktop } from "./docker-desktop.ts";
import { prepareLocalData } from "./local-db.ts";

/** The container, its volume and its image. */
export const DEV_PG = { container: "portfolio-dev-pg", volume: "portfolio-dev-pg", image: "postgres:17" } as const;
/** The host port `dev:pg` publishes Postgres on (only on 127.0.0.1). */
export const devPgPort = () => Number(process.env.DEV_PG_PORT ?? 54321);

const PREFIX = "[pg]";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs docker; returns its trimmed output, or throws with its error output. */
function docker(args: string[], options: { allowFail?: boolean; timeout?: number } = {}): string {
	const result = spawnSync("docker", args, { encoding: "utf8", timeout: options.timeout ?? 120_000 });
	if (result.status !== 0 && !options.allowFail) {
		const command = `docker ${args.slice(0, 2).join(" ")}`;
		throw new Error(`${command} failed (exit ${result.status}): ${result.stderr?.trim() ?? ""}`);
	}
	return (result.stdout ?? "").trim();
}

/** "true", "false", or "" when there is no such container. */
const running = () => docker(["inspect", "-f", "{{.State.Running}}", DEV_PG.container], { allowFail: true });

/**
 * Waits until Postgres takes queries from the host. The image's first start runs initdb on a
 * server that listens on no TCP port, then restarts, so refused connections are expected for a while.
 * Returns whether the admin is there (the seeds ran).
 */
async function ready(url: string, seconds: number): Promise<boolean> {
	const deadline = Date.now() + seconds * 1000;
	let last: unknown;
	while (Date.now() < deadline) {
		if (running() !== "true") {
			const logs = docker(["logs", "--tail", "20", DEV_PG.container], { allowFail: true });
			throw new Error(`${DEV_PG.container} stopped while starting.${logs ? `\n${logs}` : ""}`);
		}
		const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 3000 });
		try {
			await client.connect();
		} catch (error) {
			last = error;
			await client.end().catch(() => {});
			await wait(1000);
			continue;
		}
		try {
			// Two queries: Postgres resolves a table when it parses, even behind a false `and`.
			const table = await client.query<{ name: string | null }>(`select to_regclass('public."user"') as name`);
			if (!table.rows[0]?.name) return false;
			const admin = await client.query(`select 1 from public."user" where email = $1`, [E2E.users.admin.email]);
			return admin.rowCount === 1;
		} finally {
			await client.end().catch(() => {});
		}
	}
	throw new Error(`Postgres in ${DEV_PG.container} did not answer within ${seconds} s`, { cause: last });
}

/** Starts `dev:pg`'s container (or reuses a running one): migrated, and seeded when it has no admin. */
export async function startDockerDatabase({ port = devPgPort() } = {}) {
	let startedDesktop = false;
	if (!dockerAnswers()) {
		const failed = startDockerDesktop(PREFIX);
		if (failed) throw new Error(`${failed}. pnpm dev:pg needs Docker; pnpm dev:local needs nothing.`);
		startedDesktop = true;
	}
	const state = running();
	if (state === "true") {
		console.log(`${PREFIX} reusing the running ${DEV_PG.container} (stopped with this run)`);
		// It keeps the port it was started on: "127.0.0.1:54321".
		const published = docker(["port", DEV_PG.container, "5432/tcp"]).split("\n")[0] ?? "";
		port = Number(published.slice(published.lastIndexOf(":") + 1)) || port;
	} else {
		// A stopped container of that name (made by hand) would block the name: --rm leaves none.
		if (state === "false") docker(["rm", DEV_PG.container]);
		docker(
			[
				"run",
				"--detach",
				"--rm",
				"--name",
				DEV_PG.container,
				"--publish",
				`127.0.0.1:${port}:5432`,
				"--volume",
				`${DEV_PG.volume}:/var/lib/postgresql/data`,
				"--memory=512m",
				"--env",
				"POSTGRES_PASSWORD=postgres",
				DEV_PG.image,
			],
			// The first run pulls the image.
			{ timeout: 600_000 },
		);
	}
	const url = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`;
	const fresh = !(await ready(url, 90));
	await prepareLocalData(url, fresh);
	return {
		url,
		fresh,
		/** Stops the container (the volume keeps the data), then Docker Desktop if this run started it. */
		stop: async () => {
			docker(["stop", "--time", "10", DEV_PG.container], { allowFail: true });
			if (startedDesktop) stopDockerDesktop(PREFIX);
		},
	};
}
