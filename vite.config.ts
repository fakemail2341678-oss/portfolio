import { paraglideVitePlugin } from "@inlang/paraglide-js";
import babel from "@rolldown/plugin-babel";
import { sentryTanstackStart } from "@sentry/tanstackstart-react/vite";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";
import { chaalEngine } from "./scripts/engine-copy.ts"; // @chaal
import { STATIC_PAGE_CSP, STATIC_SECURITY_HEADERS } from "./src/lib/http/csp.ts";
import { emailPreviewPlugin } from "./vite/email-preview-plugin.ts";
import { entryPreloads } from "./vite/entry-preloads.ts";
import { learnPlugin } from "./vite/learn-plugin.ts";
import { pwaBuild } from "./vite/pwa-build.ts";
import { viteEnvFirst } from "./vite/vite-env-first.ts";
import { zodAlias } from "./vite/zod-alias.ts";

/**
 * Nitro bundles the server output in its own Rolldown pass, where
 * @vitejs/plugin-react's handling of "use client" does not apply. Libraries such
 * as @tanstack/react-router and sonner ship "use client" for RSC frameworks; it
 * is meaningless here (no RSC), so only that exact warning from node_modules is
 * dropped. Nitro's own ignore list is kept because this handler replaces its default.
 */
/** Files of `public/` with fixed names: a day in the cache, then a week served while it revalidates (Task 124). */
const PICTURE_CACHE = "public, max-age=86400, stale-while-revalidate=604800"; // @portfolio

// chaal:start
/** The engine's files: immutable, and the worker's own CSP allows its WebAssembly (decision 0257). */
const ENGINE_HEADERS = {
	"cache-control": "public, max-age=31536000, immutable",
	"content-security-policy": "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
} as const;
// chaal:end

/** The session's read: every section's worker keeps it, so a page opened offline knows who is signed in (decision 0472). */
const SESSION_READ = { file: "src/functions/auth.ts", name: "getSession" } as const;

// The first four are Nitro's own list (decision 0005). The last is our loaders' `await import(…)`
// of a module the page imports statically (decisions 0194, 0197): it is about the client's chunks,
// and the server's bundle has none to move (decision 0293).
const NITRO_IGNORED_CODES = new Set([
	"EVAL",
	"CIRCULAR_DEPENDENCY",
	"THIS_IS_UNDEFINED",
	"EMPTY_BUNDLE",
	"INEFFECTIVE_DYNAMIC_IMPORT",
]);

const isDependencyUseClientWarning = (code: string | undefined, message: string) =>
	code === "MODULE_LEVEL_DIRECTIVE" && message.includes('"use client"') && message.includes("node_modules");

/**
 * Fail fast on bad env, before Vite starts serving or building.
 * - Client (VITE_*) vars are inlined at build time, so they are checked for dev and build.
 * - Server vars are runtime config. They are checked for dev here, and for production
 *   when the server boots (src/server/plugins/validate-env.ts), so builds don't need production secrets.
 */
const validateEnv = async (command: "serve" | "build", mode: string) => {
	const fileEnv = loadEnv(mode, process.cwd(), "");
	// Real environment variables win over .env files, matching Vite's own precedence.
	for (const [key, value] of Object.entries(fileEnv)) process.env[key] ??= value;

	const { createClientEnv, devRoutesInProduction, DEV_ROUTES_IN_PRODUCTION } = await import(
		"./src/lib/env/client-schema.ts"
	);
	createClientEnv({ ...process.env });
	if (devRoutesInProduction(process.env)) throw new Error(DEV_ROUTES_IN_PRODUCTION);

	if (command === "serve") {
		const { createServerEnv } = await import("./src/server/env.ts");
		createServerEnv({ ...process.env });
	}
};

export default defineConfig(async ({ command, mode }) => {
	// Vitest has its own config (vitest.config.ts); this guard covers `vite` commands only.
	await validateEnv(command, mode);
	const preloads = entryPreloads();

	return {
		resolve: { tsconfigPaths: true, alias: [zodAlias] },
		// Vercel Web Analytics loads /_vercel/insights/script.js, which only Vercel serves.
		// Elsewhere (dev, local builds, e2e) it would 404 and fail the browser review's
		// console check, so the root layout renders it only in builds made on Vercel.
		define: {
			"import.meta.env.VITE_VERCEL_ANALYTICS": JSON.stringify(process.env.VERCEL ? "true" : ""),
		},
		server: {
			// Transform the entry and the layouts while the dev server starts, so the
			// first page doesn't wait for them (decision 0155).
			warmup: {
				clientFiles: ["./src/client.tsx", "./src/router.tsx", "./src/routes/__root.tsx", "./src/routes/_*.tsx"],
				ssrFiles: ["./src/server.ts", "./src/router.tsx"],
			},
		},
		build: {
			// Fonts are never inlined as data: URLs, whatever their size: the CSP allows fonts
			// from 'self' only. Small unicode-range subsets (under Vite's 4 kB limit) would
			// otherwise be blocked. Other assets keep Vite's default (decision 0108).
			assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
			// Lazy imports don't list the chunks every page has already loaded (decision 0291).
			modulePreload: { resolveDependencies: preloads.resolveDependencies },
		},
		environments: {
			client: {
				build: {
					// The entry is one chunk on purpose (the "entry" group below), 809 kB before gzip since
					// Part 9's routes (760 in 0299). The bundle budget measures what a page loads
					// (scripts/check-bundle.ts); this limit only keeps Vite's warning for a chunk that grows
					// past the entry (decisions 0299, 0353).
					chunkSizeWarningLimit: 850,
					rolldownOptions: {
						// A loader imports its feature's queries.ts with `await import(…)` to keep it out of
						// the route's options, which every page loads, and the page's own chunk imports it
						// statically (decisions 0194, 0197). Rolldown calls that import "ineffective" once
						// per module; the bundle budget measures what it is for (decision 0293). The timings
						// note names the React Compiler and Tailwind on every build: nothing to act on.
						checks: { ineffectiveDynamicImport: false, pluginTimings: false },
						output: {
							// React changes rarely: a separate chunk stays cached across deploys. See docs/decisions/.
							codeSplitting: {
								groups: [
									{
										name: "react-vendor",
										test: /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:react|react-dom|scheduler)\//,
									},
									// cva's class joiner, on its own: left alone, Rolldown may put it in tailwind-merge's
									// chunk, which the entry then imports directly (decision 0211).
									{ name: "clsx", test: /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?clsx\// },
									// The client entry with everything it imports statically (a group takes its modules'
									// dependencies along), as one chunk. Every page loads all of it anyway; left alone,
									// Rolldown 1.2.19 cut it into 76 files, each compressed on its own (decision 0299).
									{ name: "entry", test: /\/src\/client\.tsx$/ },
									// The Radix menu and overlay stack (menus, popper, Floating UI, focus and scroll locks), with
									// the kit's dropdown-menu.tsx, as one chunk. It left the entry when menus started loading on
									// first use (Task 19); left alone, Rolldown cut it into many small files, which cost the pages
									// that use it about 12 kB gzip more. Split in two (menus apart from what every overlay
									// shares), it measured worse: the form kit's fields import the menu too. What the entry still
									// needs (Slot, Primitive) stays there.
									{
										name: "radix-overlays",
										// The menu's packages, and the kit's dropdown menu itself.
										test: (id: string) =>
											/\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:@radix-ui\/react-(?:menu|dropdown-menu|popper|collection|roving-focus|focus-scope|focus-guards|dismissable-layer|portal|arrow|use-size|use-rect|use-escape-keydown)|@floating-ui\/[^/]+|react-remove-scroll(?:-bar)?|react-style-singleton|aria-hidden|use-sidecar|use-callback-ref|detect-node-es|get-nonce)\/\//.test(
												id,
											) || id.endsWith("/src/components/ui/dropdown-menu.tsx"),
									},
								],
							},
						},
					},
				},
			},
		},
		plugins: [
			// Options live in project.inlang/paraglide.config.ts (shared with the compile CLI), except
			// the output structure of production builds: one module per message, so each page ships
			// only the messages it uses. Dev keeps one module per locale (decision 0155).
			paraglideVitePlugin({
				project: "./project.inlang",
				...(command === "build" ? { outputStructure: "message-modules" as const } : {}),
			}),
			// Dev server only (apply: "serve"): /dev/emails. Never part of a build.
			emailPreviewPlugin(),
			// Dev server only: the browser's `process.env.TSS_*` globals before any module (decision 0390).
			viteEnvFirst(),
			// /dev/docs's data, built from the source (decision 0316); empty in a build without /dev.
			learnPlugin({ enabled: command === "serve" || process.env.VITE_DEV_ROUTES === "true" }),
			preloads.plugin,
			// Each build's hashed files and id, for the installable sections' service workers (decision 0470):
			// a section's shell is the entry, the root and the layouts in its folder. Its reads are kept for
			// offline: the session in each (the root asks for it on every visit), and Chaal's local play
			// works offline (decision 0472).
			pwaBuild({
				everyRead: [SESSION_READ],
				sections: {
					taskline: { folder: "src/routes/_taskline" }, // @taskline
					// kharcha:start
					kharcha: {
						folder: "src/routes/_kharcha",
						// The shell's lazy expense and payment dialogs: an expense or payment is added offline (decision 0474).
						loads: ["src/features/kharcha/expenses", "src/features/kharcha/settle"],
					},
					// kharcha:end
					// chaal:start
					chaal: {
						folder: "src/routes/_chaal",
						routes: ["src/routes/_chaal/app/chaal/play.tsx", "src/routes/_chaal/app/chaal/local/$id.tsx"],
						loads: ["src/features/chaal"],
						reads: [
							{ file: "src/functions/chaal/status.ts", name: "getChaalStatus" },
							{ file: "src/functions/chaal/connection.ts", name: "getChaalConnection" },
							{ file: "src/functions/chaal/preferences.ts", name: "getChaalPreferences" },
							{ file: "src/functions/chaal/local-games.ts", name: "listChaalLocalGames" },
							{ file: "src/functions/chaal/local-games.ts", name: "getChaalLocalGame" },
						],
					},
					// chaal:end
					apps: { folder: "src/routes/_apps" }, // @apps
				},
			}),
			// Chaal's engine: copied from the stockfish package into each language's Chaal in public/ (decisions 0263, 0472).
			chaalEngine(), // @chaal
			devtools(),
			nitro({
				// Brotli and gzip copies of every compressible asset, made at build time and served by
				// Accept-Encoding (with Vary): the Node server compresses nothing itself, so without a proxy
				// that does, the entry's 760 kB went out raw (Task 124). Pages are compressed by the proxy.
				compressPublicAssets: { gzip: true, brotli: true },
				// Validates server env at boot (see the file for why this is a Nitro plugin), and logs
				// what nothing else caught: unhandled rejections, uncaught exceptions (decision 0300).
				// A graceful stop on SIGTERM: answers close their connection, then the pool ends (decision 0427).
				plugins: [
					"./src/server/plugins/validate-env.ts",
					"./src/server/plugins/process-errors.ts",
					"./src/server/plugins/shutdown.ts",
				],
				// The Node server's own options: the largest request body (decision 0355).
				serverEntry: "./src/server/server-options.ts",
				// When the server itself fails, a browser gets the static 404 or 500 page (decision 0308).
				errorHandler: "./src/server/plugins/error-page.ts",
				// Scheduled jobs (Vercel Cron, see vercel.json): bearer CRON_SECRET, 404 when unset.
				routes: {
					"/api/cron/attachments": { handler: "./src/server/routes/cron-attachments.ts", method: "GET" },
					"/api/cron/guests": { handler: "./src/server/routes/cron-guests.ts", method: "GET" },
					"/api/cron/taskline": { handler: "./src/server/routes/cron-taskline.ts", method: "GET" }, // @taskline
					"/api/cron/marquee": { handler: "./src/server/routes/cron-marquee.ts", method: "GET" }, // @marquee
					"/marquee/api/**": { handler: "./src/server/routes/marquee-player.ts", method: "GET" }, // @marquee
					// Nitro routes so dev serves them to manifest fetches too (see the file). One per locale.
					"/manifest.webmanifest": { handler: "./src/server/routes/manifest.ts", method: "GET" },
					"/ne/manifest.webmanifest": { handler: "./src/server/routes/manifest.ts", method: "GET" },
					"/apps/manifest.webmanifest": { handler: "./src/server/routes/manifest.ts", method: "GET" }, // @apps
					"/ne/apps/manifest.webmanifest": { handler: "./src/server/routes/manifest.ts", method: "GET" }, // @apps
					// An installable section's service worker in each language: its shell, the pages it served and its
					// push notifications, scoped to its pages (decisions 0380, 0470). /apps here, the products below.
					"/apps/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" }, // @apps
					"/ne/apps/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" }, // @apps
					// Monetag's push worker, at the root where its tag registers it; 404 unless configured (decision 0301).
					"/sw.js": { handler: "./src/server/routes/monetag-sw.ts", method: "GET" },
					// taskline:start
					"/app/taskline/manifest.webmanifest": { handler: "./src/server/routes/taskline-manifest.ts", method: "GET" },
					"/ne/app/taskline/manifest.webmanifest": {
						handler: "./src/server/routes/taskline-manifest.ts",
						method: "GET",
					},
					"/app/taskline/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" },
					"/ne/app/taskline/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" },
					// taskline:end
					// marquee:start
					"/app/marquee/manifest.webmanifest": { handler: "./src/server/routes/marquee-manifest.ts", method: "GET" },
					"/ne/app/marquee/manifest.webmanifest": { handler: "./src/server/routes/marquee-manifest.ts", method: "GET" },
					// The daily source probe (decision 0238): GET what to probe, POST what it saw; 404 without its secret.
					"/api/marquee/probe": { handler: "./src/server/routes/marquee-probe.ts" },
					// marquee:end
					// chaal:start
					// Connecting Lichess and its streams, through this server so tokens never leave it (decision 0256).
					"/api/chaal/oauth/start": { handler: "./src/server/routes/chaal-oauth.ts", method: "GET" },
					"/api/chaal/oauth/callback": { handler: "./src/server/routes/chaal-oauth.ts", method: "GET" },
					"/api/chaal/stream/events": { handler: "./src/server/routes/chaal-stream.ts", method: "GET" },
					"/api/chaal/stream/game/**": { handler: "./src/server/routes/chaal-stream.ts", method: "GET" },
					"/api/chaal/stream/challenge": { handler: "./src/server/routes/chaal-stream.ts", method: "POST" },
					"/api/chaal/stream/seek": { handler: "./src/server/routes/chaal-stream.ts", method: "POST" },
					// Chaal's daily job: prunes ch_activity (decision 0266).
					"/api/cron/chaal": { handler: "./src/server/routes/cron-chaal.ts", method: "GET" },
					"/app/chaal/manifest.webmanifest": { handler: "./src/server/routes/chaal-manifest.ts", method: "GET" },
					"/ne/app/chaal/manifest.webmanifest": { handler: "./src/server/routes/chaal-manifest.ts", method: "GET" },
					"/app/chaal/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" },
					"/ne/app/chaal/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" },
					// chaal:end
					// kharcha:start
					"/app/kharcha/manifest.webmanifest": { handler: "./src/server/routes/kharcha-manifest.ts", method: "GET" },
					"/ne/app/kharcha/manifest.webmanifest": { handler: "./src/server/routes/kharcha-manifest.ts", method: "GET" },
					// Kharcha's daily job, and the unsubscribe link of its emails to people without an account (decision 0286).
					"/api/cron/kharcha": { handler: "./src/server/routes/cron-kharcha.ts", method: "GET" },
					"/api/kharcha/unsubscribe": { handler: "./src/server/routes/kharcha-unsubscribe.ts" },
					"/app/kharcha/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" },
					"/ne/app/kharcha/sw.js": { handler: "./src/server/routes/app-worker.ts", method: "GET" },
					// kharcha:end
				},
				// Security headers on every response (pages, assets, API). The CSP is per
				// request (nonce) and is added by src/middleware/security-headers.ts.
				routeRules: {
					"/**": { headers: STATIC_SECURITY_HEADERS },
					// The static 404 and 500 pages (decision 0308): their own stylesheet inline, nothing else.
					"/404.html": { headers: { "content-security-policy": STATIC_PAGE_CSP } },
					"/500.html": { headers: { "content-security-policy": STATIC_PAGE_CSP } },
					// Marquee's placeholder player is framed by this app's own pages (decision 0230).
					"/marquee/api/**": { headers: { "x-frame-options": "SAMEORIGIN" } }, // @marquee
					// portfolio:start
					// The portfolio's pictures, screenshots and social cards have fixed names (not hashed: the
					// scripts write them again under the same name), so a day, then a week served while it
					// checks. Before, browsers kept none of them (Task 124).
					"/himal/**": { headers: { "cache-control": PICTURE_CACHE } },
					"/portfolio/**": { headers: { "cache-control": PICTURE_CACHE } },
					// portfolio:end
					// marquee:start
					// Marquee's pages carry ads (decision 0301): the popunder keeps the window it opens.
					"/app/marquee": { headers: { "cross-origin-opener-policy": "same-origin-allow-popups" } },
					"/app/marquee/**": { headers: { "cross-origin-opener-policy": "same-origin-allow-popups" } },
					"/ne/app/marquee": { headers: { "cross-origin-opener-policy": "same-origin-allow-popups" } },
					"/ne/app/marquee/**": { headers: { "cross-origin-opener-policy": "same-origin-allow-popups" } },
					// marquee:end
					// chaal:start
					// Chaal's engine (decisions 0257 and 0263): hashed names, so a year's cache; a dedicated worker
					// follows its own response's CSP, so only these files may compile WebAssembly.
					// Served inside each language's Chaal, so its service worker can keep them (decision 0472).
					"/app/chaal/engine/**": { headers: ENGINE_HEADERS },
					"/ne/app/chaal/engine/**": { headers: ENGINE_HEADERS },
					// chaal:end
					// marquee:start
					// Parda was renamed Marquee (decision 0345): its old addresses move for good.
					...Object.fromEntries(
						[
							["/app/parda", "/app/marquee"],
							["/ne/app/parda", "/ne/app/marquee"],
							["/admin/parda", "/admin/marquee"],
							["/ne/admin/parda", "/ne/admin/marquee"],
							["/parda/api", "/marquee/api"],
						].flatMap(([from, to]) => [
							[from, { redirect: { to, status: 301 } }],
							[`${from}/**`, { redirect: { to: `${to}/**`, status: 301 } }],
						]),
					),
					"/work/parda": { redirect: { to: "/work/marquee", status: 301 } },
					"/ne/work/parda": { redirect: { to: "/ne/work/marquee", status: 301 } },
					// marquee:end
				},
				rolldownConfig: {
					onwarn(warning, warn) {
						if (NITRO_IGNORED_CODES.has(warning.code ?? "")) return;
						if (isDependencyUseClientWarning(warning.code, warning.message)) return;
						warn(warning);
					},
				},
			}),
			tailwindcss(),
			// learn:start start
			tanstackStart({
				router: {
					// The router plugin's default splits component, errorComponent and notFoundComponent
					// only, so a route's pendingComponent (and everything it imports) landed in the entry
					// chunk of every page. Each one is its own chunk now (decision 0151). Route options
					// must stay inline object properties: the splitter skips spreads and helper returns.
					codeSplittingOptions: {
						defaultBehavior: [["component"], ["pendingComponent"], ["errorComponent"], ["notFoundComponent"]],
					},
				},
				importProtection: {
					client: {
						// `files` replaces the defaults, so the default *.server.* rule is repeated.
						files: ["**/*.server.*", "**/src/server/**"],
					},
				},
			}),
			// learn:end start
			// learn:start react
			viteReact(),
			// React Compiler: memoizes components and hooks at build time (decision 0136). Only our
			// own source: the compiled Paraglide messages (a thousand modules) and dependencies
			// have no components, and running Babel over them made `pnpm dev` slow (decision 0155).
			// `exclude` replaces the plugin's default list, so node_modules is listed again.
			babel({
				include: [/[\\/]src[\\/].+\.[jt]sx?$/],
				exclude: [/[\\/]node_modules[\\/]/, /[\\/]src[\\/]paraglide[\\/]/],
				presets: [reactCompilerPreset()],
			}),
			// learn:end react
			// Source map upload to Sentry (must be last). Only when all three build
			// variables are set, so builds without Sentry stay silent and offline.
			...(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
				? sentryTanstackStart({
						org: process.env.SENTRY_ORG,
						project: process.env.SENTRY_PROJECT,
						authToken: process.env.SENTRY_AUTH_TOKEN,
						telemetry: false,
						// Server-function errors are captured in normalizeServerError; keep
						// middleware wrapping explicit (start.ts) instead of build-time magic.
						autoInstrumentMiddleware: false,
					})
				: []),
		],
	};
});
