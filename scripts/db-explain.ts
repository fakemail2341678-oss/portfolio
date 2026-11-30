#!/usr/bin/env node
/**
 * `pnpm db:explain [--size <rows>]` (decision 0303): every list's and search's SQL with EXPLAIN ANALYZE
 * on PGlite filled by `pnpm db:seed all --volume` (20,000 rows a list by default). It prints each
 * query's time and the big tables it reads whole, and fails over the time budget or on a page that
 * reads a big table whole without a reason. The checks are tests/server/db-explain.test.ts, which
 * `pnpm test` also runs, on 2,000 rows and without the times.
 */
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const { values } = parseArgs({
	options: { size: { type: "string", default: "20000" }, help: { type: "boolean", short: "h", default: false } },
	strict: true,
});
if (values.help) {
	console.log("Usage: pnpm db:explain [--size <rows a list>]   (default 20000)");
	process.exit(0);
}
const size = Number(values.size);
if (!(Number.isInteger(size) && size > 0)) {
	console.error("db:explain: --size is a whole number of rows above 0.");
	process.exit(1);
}

const result = spawnSync("pnpm", ["exec", "vitest", "run", "--project", "server", "tests/server/db-explain.test.ts"], {
	stdio: "inherit",
	shell: process.platform === "win32",
	env: { ...process.env, DB_EXPLAIN: "1", DB_EXPLAIN_SIZE: String(size) },
});
process.exit(result.status ?? 1);
