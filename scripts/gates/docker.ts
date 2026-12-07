/**
 * G42: the Docker image, smoke-tested the way Coolify runs it (decision 0409). It builds the
 * `Dockerfile` (or takes a built image), starts it beside a `postgres:17` container on a network
 * of their own, and checks:
 *
 * - the image runs as `node` and carries its HEALTHCHECK;
 * - the container migrates an empty database to the newest migration, then `/api/health` answers 200;
 * - the sign-in page renders in both locales, with a nonce CSP, and its scripts go out brotli-compressed;
 * - Docker's own healthcheck reports the container healthy, and `node cron.mjs guests` succeeds;
 * - a restart migrates nothing and serves again (the migration runner is safe to repeat).
 *
 *   node scripts/gates/docker.ts                     # build, then check (`pnpm gates --only=G42` starts Docker)
 *   DOCKER_SMOKE_IMAGE=<tag> node scripts/gates/docker.ts   # check an image built elsewhere (docker.yml)
 *   DOCKER_SMOKE_PORT=3290 …                          # the host port the app is published on
 *   DOCKER_BUILD_HEAP_MB=4096 …                       # the build's heap, when Docker has less memory
 *
 * Only Node's own modules: docker.yml runs it with Node and no install. Everything it starts is
 * removed at the end, the image too when it built it.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const PORT = Number(process.env.DOCKER_SMOKE_PORT ?? 3290);
const ORIGIN = `http://localhost:${PORT}`;
const RUN = `portfolio-smoke-${process.pid}`;
const NETWORK = RUN;
const DB = `${RUN}-db`;
const APP = `${RUN}-app`;
const BUILT = !process.env.DOCKER_SMOKE_IMAGE;
const IMAGE = process.env.DOCKER_SMOKE_IMAGE ?? `${RUN}:local`;
/** The database CI's e2e job and the Postgres gate (G34) run. */
const POSTGRES = "postgres:17";
const MIGRATIONS = (JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")) as { entries: unknown[] }).entries
	.length;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs docker; returns its trimmed output, or throws with its error output. */
function docker(args: string[], options: { inherit?: boolean; allowFail?: boolean } = {}): string {
	const result = spawnSync("docker", args, {
		encoding: "utf8",
		stdio: options.inherit ? "inherit" : "pipe",
		maxBuffer: 64 * 1024 * 1024,
	});
	if (result.status !== 0 && !options.allowFail) {
		throw new Error(`docker ${args.slice(0, 2).join(" ")} failed (exit ${result.status}): ${result.stderr ?? ""}`);
	}
	return (result.stdout ?? "").trim();
}

const failures: string[] = [];
function check(ok: boolean, what: string, detail = "") {
	console.log(`[docker] ${ok ? "ok  " : "FAIL"} ${what}${detail ? ` (${detail})` : ""}`);
	if (!ok) failures.push(what);
}

async function fetchApp(path: string, init: RequestInit = {}): Promise<Response | undefined> {
	try {
		return await fetch(`${ORIGIN}${path}`, { ...init, signal: AbortSignal.timeout(10_000) });
	} catch {
		return undefined;
	}
}

/** Waits until /api/health answers 200, or the container stops, or the time is up. */
async function healthy(seconds: number): Promise<boolean> {
	const deadline = Date.now() + seconds * 1000;
	while (Date.now() < deadline) {
		if (docker(["inspect", "-f", "{{.State.Running}}", APP], { allowFail: true }) !== "true") return false;
		if ((await fetchApp("/api/health"))?.status === 200) return true;
		await wait(1000);
	}
	return false;
}

const migrated = () =>
	Number(
		docker(["exec", DB, "psql", "-U", "postgres", "-tAc", "select count(*) from drizzle.__drizzle_migrations"], {
			allowFail: true,
		}) || -1,
	);

function cleanUp() {
	docker(["rm", "-f", APP, DB], { allowFail: true });
	docker(["network", "rm", NETWORK], { allowFail: true });
	if (BUILT) docker(["image", "rm", IMAGE], { allowFail: true });
}

try {
	if (BUILT) {
		console.log(`[docker] building the image (${IMAGE})`);
		const heap = process.env.DOCKER_BUILD_HEAP_MB;
		docker(
			[
				"build",
				"--build-arg",
				"VITE_APP_TITLE=Smoke",
				"--build-arg",
				`VITE_SITE_URL=${ORIGIN}`,
				...(heap ? ["--build-arg", `BUILD_HEAP_MB=${heap}`] : []),
				"-t",
				IMAGE,
				".",
			],
			{ inherit: true },
		);
	}

	const config = JSON.parse(docker(["image", "inspect", "-f", "{{json .Config}}", IMAGE])) as {
		User?: string;
		Healthcheck?: { Test?: string[] };
	};
	const size = Number(docker(["image", "inspect", "-f", "{{.Size}}", IMAGE]));
	console.log(`[docker] image ${IMAGE}: ${Math.round(size / 1024 / 1024)} MB`);
	check(config.User === "node", "the image runs as node", config.User || "root");
	check(Boolean(config.Healthcheck?.Test?.length), "the image has a HEALTHCHECK");

	docker(["network", "create", NETWORK]);
	docker([
		"run",
		"-d",
		"--name",
		DB,
		"--network",
		NETWORK,
		"--network-alias",
		"db",
		"-e",
		"POSTGRES_PASSWORD=smoke",
		POSTGRES,
	]);
	const dbDeadline = Date.now() + 60_000;
	while (
		docker(["exec", DB, "pg_isready", "-U", "postgres", "-h", "127.0.0.1"], { allowFail: true }).includes(
			"accepting",
		) === false
	) {
		if (Date.now() > dbDeadline) throw new Error("postgres did not start in 60 s");
		await wait(1000);
	}

	const env = {
		DATABASE_URL: "postgres://postgres:smoke@db:5432/postgres",
		BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
		BETTER_AUTH_URL: ORIGIN,
		EMAIL_PROVIDER: "resend",
		// Never used: the smoke test sends no mail. The production build refuses to start without a provider.
		RESEND_API_KEY: "re_smoke_never_sent",
		EMAIL_FROM: "Smoke <smoke@example.com>",
		CRON_SECRET: randomBytes(24).toString("hex"),
	};
	docker([
		"run",
		"-d",
		"--name",
		APP,
		"--network",
		NETWORK,
		"-p",
		`127.0.0.1:${PORT}:3000`,
		...Object.entries(env).flatMap(([key, value]) => ["-e", `${key}=${value}`]),
		IMAGE,
	]);

	const up = await healthy(120);
	check(up, "the container migrates and /api/health answers 200");
	if (!up) throw new Error("the app never became healthy");
	check(migrated() === MIGRATIONS, `every migration is applied (${MIGRATIONS})`, `${migrated()} in the database`);

	// The sign-in page, not the portfolio's: the image holds no seeds, and the portfolio needs its
	// profile (`pnpm db:seed portfolio`) before it renders.
	for (const path of ["/login", "/ne/login"]) {
		const page = await fetchApp(path, { headers: { "accept-encoding": "identity" } });
		const html = (await page?.text()) ?? "";
		const csp = page?.headers.get("content-security-policy") ?? "";
		const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
		check(
			page?.status === 200 && /^text\/html/.test(page.headers.get("content-type") ?? ""),
			`${path} renders`,
			String(page?.status),
		);
		check(Boolean(nonce) && html.includes(`nonce="${nonce}"`), `${path} carries a nonce CSP its scripts use`);
		if (path === "/login") {
			// The build writes a .br copy only of a file big enough to gain from it: one of the
			// page's scripts must go out compressed, every one must answer 200.
			const scripts = [...new Set([...html.matchAll(/"(\/assets\/[^"]+\.js)"/g)].map((match) => match[1] ?? ""))];
			const encodings = await Promise.all(
				scripts.map(async (script) => {
					const asset = await fetchApp(script, { headers: { "accept-encoding": "br, gzip" } });
					await asset?.arrayBuffer();
					return asset?.status === 200 ? (asset.headers.get("content-encoding") ?? "none") : `HTTP ${asset?.status}`;
				}),
			);
			check(
				scripts.length > 0 && encodings.every((encoding) => !encoding.startsWith("HTTP")),
				"the page's scripts answer 200",
				`${scripts.length} scripts`,
			);
			check(
				encodings.includes("br"),
				"its scripts go out brotli-compressed",
				`${encodings.filter((encoding) => encoding === "br").length} of ${scripts.length}`,
			);
		}
	}

	const head = await fetchApp("/api/health", { method: "HEAD" });
	check(head?.status === 200, "HEAD /api/health answers 200", String(head?.status));

	const cron = spawnSync("docker", ["exec", APP, "node", "cron.mjs", "guests"], { encoding: "utf8" });
	check(cron.status === 0, "node cron.mjs guests succeeds", cron.stdout.trim().slice(0, 120));

	// The first HEALTHCHECK runs 30 s after the start (its interval).
	let health = "";
	const healthDeadline = Date.now() + 90_000;
	while (Date.now() < healthDeadline) {
		health = docker(["inspect", "-f", "{{.State.Health.Status}}", APP], { allowFail: true });
		if (health !== "starting") break;
		await wait(2000);
	}
	check(health === "healthy", "Docker's healthcheck reports healthy", health);

	docker(["restart", APP]);
	check(await healthy(60), "after a restart it migrates nothing and serves again");
	check(migrated() === MIGRATIONS, "the restart applied no migration twice", `${migrated()} in the database`);
} catch (error) {
	failures.push(error instanceof Error ? error.message : String(error));
	console.error(`[docker] ${failures.at(-1)}`);
} finally {
	if (failures.length > 0) {
		console.error("[docker] the app container's log:");
		const logs = spawnSync("docker", ["logs", "--tail", "60", APP], { encoding: "utf8" });
		console.error(`${logs.stdout ?? ""}${logs.stderr ?? ""}`);
	}
	cleanUp();
}

if (failures.length > 0) {
	console.error(`[docker] ${failures.length} checks failed`);
	process.exit(1);
}
console.log("[docker] the image builds, migrates, serves and stays healthy");
