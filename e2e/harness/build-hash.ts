/**
 * A hash of everything the production build is made from, so the harness builds only when one of
 * them changed (Part 9 Task 99, decision 0296). The build took 94 s of every local e2e run, and
 * most reruns change a test, not the app.
 *
 * The hash is kept inside `.output/`: any other build (`pnpm build`, with a developer's own env)
 * empties that folder first, so its output is never mistaken for the harness's.
 *
 * CI builds once, in its `build-e2e` job (build.ts, decision 0420), and caches `.output` under this
 * hash; the check here stays as the safety net for a job that restores nothing or something stale.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** What `vite build` reads. Tests, docs, scripts and the harness itself are not in the build. */
const INPUTS = [
	"src",
	"public",
	"messages",
	"project.inlang",
	"vite",
	"vite.config.ts",
	"tsconfig.json",
	"package.json",
	"pnpm-lock.yaml",
	"components.json",
	// A developer's own VITE_ values, where the harness doesn't set them: every file a production
	// build of Vite reads them from.
	".env",
	".env.local",
	".env.production",
	".env.production.local",
];
/** Written by the build itself or by `pnpm install`: the same for the same inputs. */
const GENERATED = new Set([
	"src/paraglide",
	"src/routeTree.gen.ts",
	"public/app/chaal/engine",
	"public/ne/app/chaal/engine",
	"project.inlang/cache",
]);
const STAMP = ".output/.e2e-build-hash";

function buildHash(env: Record<string, string>) {
	const hash = createHash("sha256");
	const add = (file: string) => {
		const name = file.replaceAll(path.sep, "/");
		if (GENERATED.has(name)) return;
		const entries = readdirSync(file, { withFileTypes: true, encoding: "utf8" }).sort((a, b) =>
			a.name < b.name ? -1 : 1,
		);
		for (const entry of entries) {
			const child = path.join(file, entry.name);
			if (entry.isDirectory()) add(child);
			else if (!GENERATED.has(child.replaceAll(path.sep, "/"))) hash.update(child).update(readFileSync(child));
		}
	};
	for (const input of INPUTS) {
		// Read first, no check before it: nothing can change between a check and the read. A folder
		// answers EISDIR and is walked; an input that isn't there is skipped.
		let content: Buffer;
		try {
			content = readFileSync(input);
		} catch (error) {
			const code = (error as NodeJS.ErrnoException).code;
			if (code === "EISDIR") add(input);
			else if (code !== "ENOENT") throw error;
			continue;
		}
		hash.update(input).update(content);
	}
	// The public settings are compiled into the bundle.
	hash.update(JSON.stringify(Object.entries(env).sort()));
	return hash.digest("hex");
}

/** Whether `.output` is the harness's own build of the source as it is now; `stamp()` records that it is. */
export function buildCache(env: Record<string, string>) {
	const hash = buildHash(env);
	return {
		/** Of the source and the settings; the harness reports it at `/e2e/run`. */
		hash,
		fresh: existsSync(".output/server/index.mjs") && existsSync(STAMP) && readFileSync(STAMP, "utf8") === hash,
		stamp: () => writeFileSync(STAMP, hash),
	};
}

/** App settings a developer's shell may export; the harness's build and server get only its own values. */
const APP_ENV =
	/^(VITE_|DATABASE_|EMAIL_|RESEND_|BETTER_AUTH_|AUTH_|TURNSTILE_|GOOGLE_|ADMIN_|DEMO_|SENTRY_|CLOUDINARY_|CRON_|TMDB_|MARQUEE_|LICHESS_|CHAAL_|GEMINI_|AI_)/;
/** This process's environment without the app's settings. */
export const inheritedEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !APP_ENV.test(key)));

/**
 * Builds the app with `env` as its public settings (`vite build`), unless `.output` is already its
 * build of the source as it is now; stamps the hash after a build. Exits the process when the build fails.
 */
export function ensureBuild(env: Record<string, string>, log: (message: string) => void) {
	const built = buildCache(env);
	if (built.fresh) {
		log("the source hasn't changed since the last build: reusing .output");
		return built;
	}
	log("building (vite build)…");
	// Vite writes notes (plugin timings, chunk sizes) to stderr. Playwright shows the webServer's
	// stderr as an error in UI mode, so a successful build's stderr goes to stdout instead.
	const build = spawnSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
		stdio: ["ignore", "inherit", "pipe"],
		env: { ...inheritedEnv, ...env },
	});
	if (build.status !== 0) {
		process.stderr.write(build.stderr);
		process.exit(build.status ?? 1);
	}
	process.stdout.write(build.stderr);
	built.stamp();
	return built;
}
