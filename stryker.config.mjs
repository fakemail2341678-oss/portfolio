/**
 * Mutation testing, `pnpm test:mutation` (Part 9 Task 123a, decision 0352): Stryker changes the
 * code that decides money, lists and access one small edit at a time (a `<` for a `<=`, a branch
 * taken away) and runs the tests of vitest.mutation.config.ts against each change. A change no
 * test notices "survives": a behaviour nothing pins down. `--mutate <glob>` narrows a run; the
 * report is reports/mutation/mutation.html. Not in CI or `pnpm gates`: a full run takes about
 * half an hour.
 */
export default {
	plugins: ["@stryker-mutator/vitest-runner"],
	testRunner: "vitest",
	vitest: { configFile: "vitest.mutation.config.ts", related: false },
	mutate: [
		"src/lib/i18n/currency.ts",
		"src/lib/list/*.ts",
		"src/server/db/list.ts",
		"src/features/kharcha/money/lib/*.ts", // @kharcha
		"src/server/kharcha/access.ts", // @kharcha
		"src/server/taskline/access.ts", // @taskline
	],
	// Static mutants (code that runs when a module loads, such as a schema built once) are tested
	// too: skipping them reported list params as untested that the tests did check.
	ignoreStatic: false,
	concurrency: "50%",
	reporters: ["clear-text", "progress", "html", "json"],
	htmlReporter: { fileName: "reports/mutation/mutation.html" },
	jsonReporter: { fileName: "reports/mutation/mutation.json" },
	thresholds: { high: 90, low: 80, break: null },
	tempDirName: ".stryker-tmp",
};
