import path from "node:path";
import { fileURLToPath } from "node:url";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { storybookAliases, storybookEnv } from "./.storybook/aliases.ts";
import { workersFor } from "./scripts/lib/workers.ts";
import { learnPlugin } from "./vite/learn-plugin.ts";
import { pwaBuild } from "./vite/pwa-build.ts";
import { zodAlias } from "./vite/zod-alias.ts";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Libraries stories load lazily (React.lazy, dynamic imports), or that Vite's scan misses:
 * `react-dom` itself (Marquee's `preloadHero` imports `preload`, decision 0245) was found only
 * mid-run, and the reload failed every story then in flight.
 */
const STORY_DEPS = [
	"react-dom",
	"@tiptap/react",
	"@tiptap/starter-kit",
	"recharts",
	"@dnd-kit/react",
	"@dnd-kit/react/sortable",
	"@dnd-kit/dom",
	"@dnd-kit/helpers",
	"@tanstack/react-table",
];

/** Storybook's public env for story tests (the same for both passes). */
const storybookDefines = Object.fromEntries(
	Object.entries(storybookEnv).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)]),
);

/** The fuzzing suite (G39): a server test by kind, run on its own by `pnpm test:fuzz`. */
const FUZZ = "tests/server/functions-fuzz.test.ts";

// learn:start wasm-pool
/**
 * The projects that run PGlite (WebAssembly) take child processes: Node 24's V8 aborts a process
 * when a worker thread that ran WebAssembly ends beside another ("Check failed: jit_page.has_value()",
 * nodejs/node#67556 and #66366, not fixed in 24.x). Twice in CI's first week of the 44 gates; one
 * isolate per process can't meet it (decision 0413).
 */
const WASM_POOL = { pool: "forks" as const };
// learn:end wasm-pool

// learn:start shared
/** What every project of `pnpm test` shares. */
const nodeTests = {
	// Worker threads, not child processes: a worker starts faster and the three projects ran 10 to 25%
	// faster on them (server 87 s to 67 s). jsdom runs in a thread; PGlite no longer does (WASM_POOL).
	pool: "threads" as const,
	restoreMocks: true,
	unstubEnvs: true,
	// jsdom interaction tests (calendar and country pickers via userEvent) can take
	// several seconds on a busy machine; 5 s made them flaky, not wrong.
	testTimeout: 15_000,
};
// learn:end shared

// Separate from vite.config.ts so tests don't run the app's env validation,
// Nitro or TanStack Start plugins. Each test supplies the env it needs.
export default defineConfig({
	// Compiles messages before tests run (options from project.inlang/paraglide.config.ts).
	// learnPlugin resolves `virtual:learn` (empty here: tests/server/learn.test.ts mocks it with the real data),
	// pwaBuild `virtual:pwa-build` (no build here: the section workers cache nothing).
	plugins: [
		paraglideVitePlugin({ project: "./project.inlang" }),
		learnPlugin({ enabled: false }),
		pwaBuild({ sections: {} }),
	],
	resolve: { tsconfigPaths: true, alias: [zodAlias] },
	test: {
		// Transformed modules are kept on disk (node_modules/.vitest-cache) and reused by the next run
		// and by every worker: a server test file imports the schema and its services again, and
		// importing was 26% of `pnpm test` (Part 9 Task 99, decision 0296).
		fsModuleCache: true,
		// The compiled messages (src/paraglide, 10 MB of plain JavaScript for 7,227 messages in two
		// locales) are loaded by Node itself, not through Vite's module runner: nearly every test file
		// imports them, and through the runner that took 0.8 s a file.
		server: { deps: { external: [/[\\/]src[\\/]paraglide[\\/]/] } },
		// `pnpm test:coverage`: v8 coverage of the app code, then a per-area table
		// (scripts/coverage-report.ts). Generated code and stories are not measured.
		coverage: {
			provider: "v8",
			include: ["src/**/*.{ts,tsx}"],
			exclude: [
				"src/paraglide/**",
				"src/routeTree.gen.ts",
				"src/**/*.stories.tsx",
				"src/components/forms/story-harness.tsx",
				"src/**/*.d.ts",
			],
			reporter: ["text-summary", "json-summary", "html"],
			reportsDirectory: "coverage",
			/*
			 * Floors per kind of code and per layer (Part 9 Task 123, decision 0351): `pnpm test:coverage`
			 * (CI, `pnpm gates --full`) fails under any of them. Each is what was measured, less at least half
			 * a point, rounded down; raise one by hand when its area gains tests. There is no floor on the
			 * whole: removing a layer (`pnpm strip-demo`) changes the mix, and a layer's own lines go with it.
			 * Pages, routes and components are run by Storybook and e2e too, which v8 doesn't see here.
			 */
			thresholds: {
				"src/server/!(taskline|marquee|chaal|kharcha|portfolio|apps|guests)/**": {
					lines: 84,
					branches: 81,
					functions: 73,
				},
				"src/server/*.ts": { lines: 98, branches: 93, functions: 99 },
				"src/lib/**": { lines: 90, branches: 85, functions: 87 },
				"src/hooks/**": { lines: 89, branches: 90, functions: 88 },
				"src/middleware/**": { lines: 99, branches: 92, functions: 99 },
				"src/components/**": { lines: 63, branches: 47, functions: 59 },
				"src/features/!(taskline|marquee|chaal|kharcha|portfolio|apps|dev)/**": {
					lines: 33,
					branches: 20,
					functions: 22,
				},
				// Thin createServerFn wrappers: their bodies run only inside Start (functions-contract.test.ts calls their chains).
				"src/functions/**": { lines: 51 },
				"src/routes/**": { lines: 32, branches: 15, functions: 23 },
				"src/server/taskline/**": { lines: 96, branches: 79, functions: 96 }, // @taskline
				"src/features/taskline/**": { lines: 40, branches: 32, functions: 23 }, // @taskline
				"src/server/marquee/**": { lines: 95, branches: 82, functions: 95 }, // @marquee
				"src/features/marquee/**": { lines: 39, branches: 27, functions: 21 }, // @marquee
				"src/server/chaal/**": { lines: 96, branches: 80, functions: 95 }, // @chaal
				"src/features/chaal/**": { lines: 50, branches: 36, functions: 32 }, // @chaal
				"src/server/kharcha/**": { lines: 97, branches: 83, functions: 96 }, // @kharcha
				"src/features/kharcha/**": { lines: 35, branches: 25, functions: 22 }, // @kharcha
				"src/server/portfolio/**": { lines: 95, branches: 72, functions: 93 }, // @portfolio
				"src/features/portfolio/**": { lines: 42, branches: 36, functions: 20 }, // @portfolio
				"src/server/{apps,guests}/**": { lines: 98, branches: 84, functions: 98 }, // @apps
				"src/features/apps/**": { lines: 32, branches: 21, functions: 18 }, // @apps
			},
		},
		// learn:start unit
		/*
		 * `pnpm test` is three projects, one per kind of test (Part 9 Task 99, decision 0296), so each
		 * loads only the setup it needs and takes the workers its memory allows (scripts/lib/workers.ts).
		 * Projects with different worker counts can't run together, so each has its own group, lightest
		 * first. A file's `@vitest-environment` comment still wins over its project's environment.
		 */
		projects: [
			{
				// Pure logic and the guard tests that read the source: no DOM setup, no database.
				extends: true,
				test: {
					...nodeTests,
					name: "unit",
					include: ["tests/unit/**/*.test.{ts,tsx}"],
					environment: "node",
					setupFiles: ["tests/setup/env.ts", "tests/setup/dom.ts"],
					// One module graph per worker, not per file: these tests keep no state between files (they
					// pass in any order), and importing was over half their time. The other two projects stay
					// isolated: shuffled without isolation, a components file and a server file failed.
					isolate: false,
					maxWorkers: workersFor("unit"),
					sequence: { groupOrder: 0 },
				},
			},
			// learn:end unit
			// learn:start components
			{
				// Components in jsdom.
				extends: true,
				test: {
					...nodeTests,
					name: "components",
					include: ["tests/components/**/*.test.{ts,tsx}"],
					environment: "jsdom",
					setupFiles: ["tests/setup/env.ts", "tests/setup/dom.ts"],
					maxWorkers: workersFor("components"),
					sequence: { groupOrder: 1 },
				},
			},
			// learn:end components
			// learn:start server
			{
				// Services and server functions on PGlite.
				extends: true,
				test: {
					...nodeTests,
					...WASM_POOL,
					name: "server",
					include: ["tests/server/**/*.test.{ts,tsx}"],
					exclude: [FUZZ],
					environment: "node",
					setupFiles: ["tests/setup/env.ts", "tests/setup/dom.ts"],
					// One migrated PGlite database per run, loaded by createTestDb (tests/utils/test-db.ts).
					globalSetup: ["tests/setup/pglite.ts"],
					maxWorkers: workersFor("server"),
					sequence: { groupOrder: 2 },
				},
			},
			// learn:end server
			// learn:start postgres
			{
				// `pnpm test:postgres` (G34, decision 0402): the server tests once more, on real Postgres 17 in
				// Docker (Testcontainers), from a template every migration ran on from zero. Not part of
				// `pnpm test`: it needs Docker, which `pnpm gates --only=G34` starts.
				extends: true,
				test: {
					...nodeTests,
					name: "postgres",
					include: ["tests/server/**/*.test.{ts,tsx}"],
					exclude: [FUZZ],
					environment: "node",
					setupFiles: ["tests/setup/env.ts", "tests/setup/dom.ts"],
					globalSetup: ["tests/setup/postgres.ts"],
					maxWorkers: workersFor("server"),
					sequence: { groupOrder: 6 },
				},
			},
			// learn:end postgres
			// learn:start fuzz
			{
				// `pnpm test:fuzz` (G39, decision 0401): every server function's handler run with inputs made
				// from its Zod schema, on PGlite. Not part of `pnpm test`: it takes minutes, not seconds.
				extends: true,
				test: {
					...nodeTests,
					...WASM_POOL,
					name: "fuzz",
					include: [FUZZ],
					environment: "node",
					setupFiles: ["tests/setup/env.ts"],
					globalSetup: ["tests/setup/pglite.ts"],
					sequence: { groupOrder: 5 },
				},
			},
			// learn:end fuzz
			// learn:start api
			{
				// `pnpm test:api` (G33, decision 0400): the HTTP contract of every server function and route,
				// against the e2e harness's production server. Not part of `pnpm test`: it needs that server.
				extends: true,
				test: {
					name: "api",
					include: ["tests/api/**/*.test.ts"],
					environment: "node",
					globalSetup: ["tests/setup/api.ts"],
					// Each file's checks call the server one after another; the files run side by side.
					testTimeout: 120_000,
					maxConcurrency: 4,
					sequence: { groupOrder: 4 },
				},
			},
			// learn:end api
			// learn:start stories
			{
				// `pnpm test:storybook`: every story renders in a real browser; play functions run and
				// the a11y addon fails the story on any violation. Twice, as two instances of one project:
				// "storybook" (English, light) and "storybook-dark-ne" (Nepali, dark). The instances share
				// one Vite server and one dependency optimization; as two projects they had one each, and
				// the first run after an install failed while the second server optimized under running
				// stories (decision 0292).
				// addon-vitest applies the preview and addon annotations itself (no setup file).
				extends: true,
				plugins: [storybookTest({ configDir: path.join(dirname, ".storybook") }), tailwindcss()],
				resolve: { alias: storybookAliases },
				// Pre-bundled: found mid-run (charts and sortables load on demand), Vite would
				// re-optimize and reload the page under a running story.
				optimizeDeps: { include: STORY_DEPS },
				define: storybookDefines,
				test: {
					name: "stories",
					// Rendering in a real browser is slower than jsdom; give stories (Tiptap, axe) room.
					testTimeout: 30_000,
					maxWorkers: workersFor("storybook"),
					sequence: { groupOrder: 3 },
					browser: {
						enabled: true,
						headless: true,
						// The installed Chrome: no Playwright browser download needed.
						provider: playwright({ launchOptions: { channel: "chrome" } }),
						// `pnpm test:storybook` runs each instance in a process of its own (scripts/test-storybook.ts):
						// a page holds about 1 GB, and in one process the first instance's pages stay open while
						// the second runs.
						instances: [
							{ browser: "chromium", name: "storybook" },
							// The variant is set by a setup file, read by .storybook/preview.tsx (.storybook/variant.ts).
							{ browser: "chromium", name: "storybook-dark-ne", setupFiles: [".storybook/variant-dark-ne.ts"] },
						],
					},
				},
			},
			// learn:end stories
		],
	},
});
