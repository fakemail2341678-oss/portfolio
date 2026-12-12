/**
 * Mutation testing, `pnpm test:mutation` (Part 9 Task 123a, decisions 0352 and 0412): Stryker
 * changes the code that decides money, lists, access, auth, RBAC and guest sessions one small edit
 * at a time (a `<` for a `<=`, a branch taken away) and runs the tests of vitest.mutation.config.ts
 * against each change. A change no test notices "survives": a behaviour nothing pins down.
 * `--mutate <glob>` narrows a run; the report is reports/mutation/mutation.html. G24 of `pnpm gates --full`, and weekly in CI
 * (.github/workflows/mutation.yml, in three shards: scripts/mutation-shard.ts): a full run takes over two hours.
 */
// learn:start what
export default {
	plugins: ["@stryker-mutator/vitest-runner"],
	testRunner: "vitest",
	vitest: { configFile: "vitest.mutation.config.ts", related: false },
	mutate: [
		"src/lib/i18n/currency.ts",
		"src/lib/list/*.ts",
		"src/server/db/list.ts",
		// Auth, RBAC and guests (Task 14 of the 44 gates, decision 0412)
		"src/middleware/auth.ts",
		"src/lib/session.ts",
		"src/lib/guests.ts",
		"src/features/rbac/lib/permissions.ts",
		"src/features/rbac/lib/route-guard.ts",
		"src/server/rbac/service.ts",
		"src/server/rbac/repository.ts:37-56", // permissionsForUser
		"src/server/auth/policy.ts",
		"src/server/guests/*.ts",
		// learn:end what
		// The products' money, gates and resolvers
		"src/features/kharcha/money/lib/*.ts", // @kharcha
		"src/server/kharcha/access.ts", // @kharcha
		"src/server/taskline/access.ts", // @taskline
		"src/middleware/apps.ts:12-19", // @apps
		"src/middleware/taskline.ts:14-23", // @taskline
		"src/middleware/kharcha.ts:13-22", // @kharcha
		"src/server/chaal/context.ts:65-70", // @chaal
		"src/server/marquee/profiles/service.ts:56-151", // @marquee
	],
	// learn:start run
	// Static mutants (code that runs when a module loads, such as a schema built once) are tested
	// too: skipping them reported list params as untested that the tests did check.
	ignoreStatic: false,
	// Copied into every sandbox otherwise: the local databases and tools, builds and reports
	// (22,684 files, most of them in .data).
	ignorePatterns: [
		".data",
		".output",
		".nitro",
		".tanstack",
		".vercel",
		"storybook-static",
		"playwright-report",
		"test-results",
		"coverage",
	],
	concurrency: "50%",
	reporters: ["clear-text", "progress", "html", "json"],
	htmlReporter: { fileName: "reports/mutation/mutation.html" },
	jsonReporter: { fileName: "reports/mutation/mutation.json" },
	// Under 85% the run fails (the weekly job goes red): every part measured 89–97% after its
	// survivors were killed (decisions 0352, 0412), so a drop means new code nothing tests.
	thresholds: { high: 90, low: 80, break: 85 },
	tempDirName: ".stryker-tmp",
	// learn:end run
};
