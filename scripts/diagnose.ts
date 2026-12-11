/**
 * pnpm diagnose: checks what most often stops the app from starting or a test
 * run from passing, and prints the fix for each problem (decision 0156).
 *
 *   ✔ fine   ! worth a look (doesn't block)   ✖ blocks dev, tests or a deploy
 *
 * Exits with 1 when anything is ✖. Read-only: it changes nothing.
 * (Named `diagnose` because `pnpm doctor` is pnpm's own command.)
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import pg from "pg";

type Result = { level: "ok" | "warn" | "fail"; label: string; fix?: string };
const results: Result[] = [];
const ok = (label: string) => results.push({ level: "ok", label });
const warn = (label: string, fix?: string) => results.push({ level: "warn", label, fix });
const fail = (label: string, fix?: string) => results.push({ level: "fail", label, fix });

const version = (value: string) =>
	value
		.replace(/^[^\d]*/, "")
		.split(".")
		.map((part) => Number(part) || 0); // "24.x": a wildcard counts as 0
const atLeast = (actual: number[], wanted: number[]) => {
	for (let index = 0; index < wanted.length; index++) {
		const a = actual[index] ?? 0;
		const w = wanted[index] ?? 0;
		if (a !== w) return a > w;
	}
	return true;
};

// --- Toolchain --------------------------------------------------------------
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { engines: { node: string }; packageManager: string };
const node = version(process.versions.node);
const minNode = version(pkg.engines.node);
const nvmrc = existsSync(".nvmrc") ? readFileSync(".nvmrc", "utf8").trim() : "";
if (!atLeast(node, minNode)) {
	fail(
		`Node ${process.versions.node} is older than ${pkg.engines.node}`,
		`Install Node ${nvmrc || "24"} (see .nvmrc).`,
	);
} else if (nvmrc && node[0] !== Number(nvmrc)) {
	warn(`Node ${process.versions.node}; CI and Vercel use ${nvmrc} (.nvmrc)`, `Switch with: nvm use ${nvmrc}`);
} else ok(`Node ${process.versions.node}`);

const pnpmWanted = pkg.packageManager.split("@")[1] ?? "";
const pnpmUsed = process.env.npm_config_user_agent?.match(/pnpm\/([\d.]+)/)?.[1];
if (pnpmUsed && pnpmUsed !== pnpmWanted) {
	warn(`pnpm ${pnpmUsed}; the project pins ${pnpmWanted}`, "Run: corepack enable (then pnpm picks the pinned version)");
} else ok(`pnpm ${pnpmUsed ?? pnpmWanted}`);

if (!existsSync("node_modules")) fail("Dependencies aren't installed", "Run: pnpm install");

// --- Environment ------------------------------------------------------------
if (!existsSync(".env")) {
	fail(".env is missing", "Run: pnpm setup:local (creates it from .env.example)");
} else {
	process.loadEnvFile(".env");
	try {
		const { createClientEnv } = await import("../src/lib/env/client-schema.ts");
		createClientEnv({ ...process.env });
		const { createServerEnv } = await import("../src/server/env.ts");
		createServerEnv({ ...process.env });
		ok(".env is valid (client and server)");
	} catch (error) {
		fail(
			error instanceof Error ? error.message : String(error),
			"Edit .env (every variable is explained in .env.example)",
		);
	}
}

const configured = (keys: string[]) => keys.every((key) => Boolean(process.env[key]));
const services: Array<[string, string[]]> = [
	["Sentry (errors)", ["VITE_SENTRY_DSN"]],
	["PostHog (analytics, flags)", ["VITE_POSTHOG_KEY"]],
	["Resend (email)", ["RESEND_API_KEY"]],
	["Cloudinary (uploads)", ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]],
	["Turnstile (captcha)", ["TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY"]],
	["Google sign-in", ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
	["Taskline's live boards", ["TASKLINE_REALTIME_KEY"]], // @taskline
	["TMDB (Marquee's catalogue)", ["TMDB_READ_TOKEN"]], // @marquee
	["Marquee's source probe", ["MARQUEE_PROBE_SECRET"]], // @marquee
	["Marquee's watch parties", ["MARQUEE_REALTIME_KEY"]], // @marquee
	["Chaal: connecting Lichess", ["CHAAL_TOKEN_KEY"]], // @chaal
	["Chaal: the opening explorer for visitors", ["LICHESS_APP_TOKEN"]], // @chaal
];
const on = services.filter(([, keys]) => configured(keys)).map(([name]) => name);
const off = services.filter(([, keys]) => !configured(keys)).map(([name]) => name);
ok(
	`Services on: ${on.join(", ") || "none"}${off.length ? `; off: ${off.join(", ")} (each works without its key)` : ""}`,
);

// --- Database ---------------------------------------------------------------
const databaseUrl = process.env.DATABASE_URL;
if (databaseUrl) {
	const { withVerifiedSsl } = await import("../src/server/db/connection-string.ts");
	const client = new pg.Client({ connectionString: withVerifiedSsl(databaseUrl), connectionTimeoutMillis: 10_000 });
	try {
		await client.connect();
		const timings: number[] = [];
		for (let index = 0; index < 3; index++) {
			const start = performance.now();
			await client.query("select 1");
			timings.push(performance.now() - start);
		}
		const latency = Math.round(timings.sort((a, b) => a - b)[1] ?? 0);
		if (latency > 100) {
			warn(
				`Database reachable, ${latency} ms per query: every page waits for several of these`,
				"For fast local development run: pnpm dev:local (a local Postgres in .data/pglite)",
			);
		} else ok(`Database reachable (${latency} ms per query)`);

		const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")) as { entries: unknown[] };
		const applied = await client
			.query<{ count: number }>("select count(*)::int as count from drizzle.__drizzle_migrations")
			.then((result) => result.rows[0]?.count ?? 0)
			.catch(() => 0);
		const pending = journal.entries.length - applied;
		if (pending > 0) fail(`${pending} migration(s) not applied to this database`, "Run: pnpm db:migrate");
		else ok(`Migrations applied (${applied})`);

		// Over Neon's pooler the app can't send its limits when it connects; the role carries them (0302).
		const { isPooled } = await import("../src/server/db/connection-string.ts");
		if (isPooled(databaseUrl)) {
			const { rows } = await client.query<{ value: string }>("show statement_timeout");
			if (rows[0]?.value === "0") {
				warn(
					"No statement timeout on this database's role: a slow query can run as long as it likes",
					"Run once on the direct connection: alter role current_user set statement_timeout = '15s'; alter role current_user set idle_in_transaction_session_timeout = '30s'",
				);
			} else ok(`Statement timeout ${rows[0]?.value}`);
		}
	} catch (error) {
		const local = /127\.0\.0\.1:54320/.test(databaseUrl);
		const docker = /127\.0\.0\.1:54321/.test(databaseUrl);
		fail(
			`Can't reach the database: ${error instanceof Error ? error.message : error}`,
			local
				? "That's the dev:local database: start it with pnpm dev:local"
				: docker
					? "That's the dev:pg database: start it with pnpm dev:pg"
					: "Check DATABASE_URL in .env (a suspended Neon database can take a few seconds to wake: run this again), or use a local database: pnpm dev:local",
		);
	} finally {
		await client.end().catch(() => {});
	}
}

// --- Docker (optional: pnpm dev:pg and the Docker gates) ----------------------
const DEV_PG_CONTAINER = "portfolio-dev-pg"; // scripts/lib/docker-db.ts
const devPgPort = Number(process.env.DEV_PG_PORT ?? 54321);
const dockerRun = (args: string[]) => spawnSync("docker", args, { encoding: "utf8", timeout: 15_000 });
const dockerVersion = dockerRun(["version", "--format", "{{.Client.Version}}"]);
let devPgRunning = false;
if (dockerVersion.error) {
	warn(
		"Docker isn't installed: pnpm dev:pg (Postgres 17) and the Docker gates need it",
		"Optional: install Docker Desktop. pnpm dev:local needs nothing",
	);
} else if (dockerRun(["info"]).status !== 0) {
	ok(`Docker ${dockerVersion.stdout.trim()} installed, not running (pnpm dev:pg starts Docker Desktop)`);
} else {
	devPgRunning = dockerRun(["inspect", "-f", "{{.State.Running}}", DEV_PG_CONTAINER]).stdout.trim() === "true";
	ok(devPgRunning ? `Docker running; pnpm dev:pg's ${DEV_PG_CONTAINER} is up` : "Docker running");
}

// --- Generated code ---------------------------------------------------------
if (existsSync("src/paraglide/runtime.js")) ok("Paraglide messages compiled");
else fail("Paraglide messages aren't compiled (src/paraglide)", "Run: pnpm i18n:compile (pnpm dev also does it)");

// --- Ports ------------------------------------------------------------------
const inUse = (port: number) =>
	new Promise<boolean>((resolve) => {
		const probe = createServer();
		probe.once("error", () => resolve(true));
		probe.listen(port, () => probe.close(() => resolve(false)));
	});
if (await inUse(3000)) warn("Port 3000 is in use (a dev server already running?)", "pnpm dev needs it free");
else ok("Port 3000 is free");
if (!devPgRunning && (await inUse(devPgPort))) {
	warn(`Port ${devPgPort} is in use: pnpm dev:pg publishes Postgres there`, "Free it, or set DEV_PG_PORT");
}
if (await inUse(3100)) {
	warn(
		"An e2e server is running on port 3100: pnpm test:e2e reuses it as is",
		"After changing app code, stop it so the suite builds and tests the new code",
	);
}

// --- Report -----------------------------------------------------------------
const icon = { ok: "✔", warn: "!", fail: "✖" } as const;
for (const { level, label, fix } of results) {
	console.log(`${icon[level]} ${label}`);
	if (fix) console.log(`    → ${fix}`);
}
const failures = results.filter((result) => result.level === "fail").length;
console.log(failures ? `\n${failures} problem(s) to fix.` : "\nAll good.");
process.exit(failures ? 1 : 0);
