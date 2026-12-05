/**
 * pnpm dev:offline: the dev server with no outside services (docs/guides/recipes.md,
 * "Offline development"; decision 0149).
 *
 * - Database: an in-memory PGlite served over TCP (the e2e harness's server),
 *   migrated and seeded with an admin and the demo data on every start. Data is
 *   gone when it stops.
 * - Email: the console provider (messages are printed, links included).
 * - Sentry, PostHog, Cloudinary, Turnstile, Google sign-in: off (set but empty,
 *   so .env can't turn them on). Each feature already degrades without its key.
 *
 * Sign in as admin@example.com with the e2e password (e2e/harness/config.ts).
 *
 * --port <n> (default 3000) serves it on another port. Vite still refuses a second dev
 * server of the same checkout, so it runs beside `pnpm dev` only from another worktree.
 */
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { E2E } from "../e2e/harness/config.ts";
import { prepareDatabase } from "../e2e/harness/database.ts";
import { servePglite } from "../e2e/harness/pglite-server.ts";
import { ensureDevMessages } from "./lib/dev-messages.ts";
import { newPglite } from "./lib/pglite.ts";

const { values } = parseArgs({ options: { port: { type: "string", default: "3000" } }, strict: true });
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
	console.error(`[offline] --port must be a port number, got "${values.port}"`);
	process.exit(1);
}
const origin = `http://localhost:${port}`;

const served = await servePglite(newPglite(), { port: Number(process.env.OFFLINE_DB_PORT ?? 0) });
const databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${served.port}/postgres`;
const database = await prepareDatabase(databaseUrl, { reset: false });
await database.close();

const OFF = [
	"VITE_SENTRY_DSN",
	"VITE_POSTHOG_KEY",
	"VITE_MONETAG_TAG_URL",
	"VITE_MONETAG_ZONE",
	"VITE_POSTHOG_HOST",
	// The source-map upload needs all three or none (src/server/env.ts): a .env that sets them
	// would otherwise stop the start with only the token blanked.
	"SENTRY_AUTH_TOKEN",
	"SENTRY_ORG",
	"SENTRY_PROJECT",
	"CLOUDINARY_CLOUD_NAME",
	"CLOUDINARY_API_KEY",
	"CLOUDINARY_API_SECRET",
	"TURNSTILE_SITE_KEY",
	"TURNSTILE_SECRET_KEY",
	"GOOGLE_CLIENT_ID",
	"GOOGLE_CLIENT_SECRET",
	"RESEND_API_KEY",
	"DATABASE_URL_UNPOOLED",
	"TASKLINE_REALTIME_KEY", // @taskline
	"TMDB_READ_TOKEN", // @marquee
	"MARQUEE_PROBE_SECRET", // @marquee
	"MARQUEE_REALTIME_KEY", // @marquee
	"MARQUEE_REALTIME_URL", // @marquee
	"CHAAL_TOKEN_KEY", // @chaal
	"LICHESS_APP_TOKEN", // @chaal
];

console.log(`[offline] database: in-memory PGlite on port ${served.port}`);
console.log(`[offline] app: ${origin}`);
console.log(`[offline] sign in as ${E2E.users.admin.email} / ${E2E.password}`);

ensureDevMessages();
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "dev", "--port", String(port), "--strictPort"], {
	stdio: "inherit",
	env: {
		...process.env,
		...Object.fromEntries(OFF.map((key) => [key, ""])),
		DATABASE_URL: databaseUrl,
		EMAIL_PROVIDER: "console",
		BETTER_AUTH_URL: origin,
		BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || "offline-dev-secret-not-for-production-0123456789",
		VITE_APP_TITLE: process.env.VITE_APP_TITLE || "App",
		VITE_SITE_URL: origin,
		// chaal:start
		// Chaal's public reads need no key, so offline they point at a closed local port:
		// its pages show Lichess as unavailable instead of calling lichess.org.
		LICHESS_API_BASE: "http://127.0.0.1:9",
		LICHESS_EXPLORER_BASE: "http://127.0.0.1:9",
		LICHESS_TABLEBASE_BASE: "http://127.0.0.1:9",
		// chaal:end
	},
});

// Ctrl+C reaches Vite too, whose exit calls this again: one stop, every caller waiting on it, so the
// process never exits while the database is still being written.
let stopping: Promise<void> | undefined;
const stop = (code: number) => {
	stopping ??= (async () => {
		vite.kill();
		await served.stop();
		process.exit(code);
	})();
	return stopping;
};
vite.on("exit", (code) => void stop(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => void stop(0));
