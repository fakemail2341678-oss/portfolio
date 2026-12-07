#!/usr/bin/env node
/**
 * The migrations' checks (docs/guides/database.md, "Migrations"; decision 0302):
 *
 *   pnpm db:lint          lints the SQL of every migration from 0059 on, and says which shipped file changed
 *   pnpm db:lint --ship   records the new migrations' hashes in drizzle/shipped.json (in the commit that adds them)
 *
 * tests/unit/migrations.test.ts runs the same checks in `pnpm test`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
	checkShipped,
	LINT_FROM,
	lintMigration,
	MIGRATIONS_DIR,
	migrationFiles,
	migrationNumber,
	recordShipped,
	SHIPPED_FILE,
} from "./lib/migrations.ts";

const { values } = parseArgs({ options: { ship: { type: "boolean", default: false } }, strict: true });

let problems = 0;
for (const file of migrationFiles().filter((name) => migrationNumber(name) >= LINT_FROM)) {
	for (const finding of lintMigration(readFileSync(join(MIGRATIONS_DIR, file), "utf8"))) {
		problems++;
		console.log(`${MIGRATIONS_DIR}/${file}:${finding.line}  ${finding.rule}: ${finding.message}`);
		console.log(`    ${finding.statement}`);
	}
}
if (problems > 0) {
	console.log(
		"\nIf it is meant, say why on the line above the statement: -- lint-allow <rule>: <reason> (docs/guides/database.md)",
	);
}

if (values.ship) {
	if (problems > 0) {
		console.log("\nNot recorded: fix the findings first.");
		process.exit(1);
	}
	const added = recordShipped();
	console.log(added.length ? `${SHIPPED_FILE}: recorded ${added.join(", ")}` : `${SHIPPED_FILE}: nothing new`);
}

for (const { file, problem } of checkShipped()) {
	if (problem === "unrecorded" && values.ship) continue;
	problems++;
	console.log(
		problem === "edited"
			? `${MIGRATIONS_DIR}/${file}: shipped, and changed since. Put it back and fix forward with a new migration`
			: problem === "missing"
				? `${MIGRATIONS_DIR}/${file}: shipped, and gone. Put it back`
				: `${MIGRATIONS_DIR}/${file}: new. When it is final, record it: pnpm db:lint --ship`,
	);
}
if (problems === 0) console.log("Migrations: lint clean, shipped files unchanged.");
process.exit(problems > 0 ? 1 : 0);
