import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { defineConfig } from "vitest/config";
import { learnPlugin } from "./vite/learn-plugin.ts";
import { zodAlias } from "./vite/zod-alias.ts";

/**
 * The tests `pnpm test:mutation` (Stryker, stryker.config.mjs) runs against each mutant of the money
 * core, the list contract and the access rules (Part 9 Task 123a, decision 0352). One node project:
 * Stryker runs Vitest on one worker per process and has no browser mode. The list is the tests that
 * decide those files' behaviour; a test that only passes through them would make every run slower and
 * kill nothing the named ones don't.
 */
export default defineConfig({
	plugins: [paraglideVitePlugin({ project: "./project.inlang" }), learnPlugin({ enabled: false })],
	resolve: { tsconfigPaths: true, alias: [zodAlias] },
	test: {
		server: { deps: { external: [/[\\/]src[\\/]paraglide[\\/]/] } },
		pool: "threads",
		restoreMocks: true,
		unstubEnvs: true,
		testTimeout: 30_000,
		environment: "node",
		setupFiles: ["tests/setup/env.ts", "tests/setup/dom.ts"],
		globalSetup: ["tests/setup/pglite.ts"],
		include: [
			// Money
			"tests/unit/currency.test.ts",
			"tests/unit/kharcha-money.test.ts", // @kharcha
			"tests/unit/kharcha-money-edges.test.ts", // @kharcha
			// The list contract
			"tests/unit/list.test.ts",
			"tests/unit/list-properties.test.ts",
			"tests/unit/list-edges.test.ts",
			"tests/unit/search.test.ts",
			"tests/unit/crud-route.test.ts",
			"tests/server/db-list.test.ts",
			"tests/server/rate-limit-and-cursor.test.ts",
			// Access
			"tests/unit/kharcha-access-properties.test.ts", // @kharcha
			"tests/server/kharcha-access.test.ts", // @kharcha
			"tests/server/kharcha-access-edges.test.ts", // @kharcha
			"tests/unit/taskline-access-properties.test.ts", // @taskline
			"tests/unit/taskline-access-edges.test.ts", // @taskline
			"tests/server/taskline-access.test.ts", // @taskline
		],
	},
});
