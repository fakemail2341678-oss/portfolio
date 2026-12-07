/**
 * G6: the migrations match the schema, as CI checks it. `drizzle-kit generate` must find no schema
 * change (when it finds one it writes the migration, which is listed here to review and commit),
 * then `drizzle-kit check` must pass.
 *
 *   node scripts/gates/schema-matches.ts
 */
import { execFileSync, spawnSync } from "node:child_process";

const shell = process.platform === "win32";
const generate = spawnSync("pnpm", ["exec", "drizzle-kit", "generate"], {
	encoding: "utf8",
	shell,
	stdio: ["ignore", "pipe", "pipe"],
});
const output = `${generate.stdout ?? ""}${generate.stderr ?? ""}`;
if (generate.status !== 0 || !/No schema changes/.test(output)) {
	console.error(output.trim());
	const written = execFileSync("git", ["status", "--porcelain", "--", "drizzle"], { encoding: "utf8" }).trim();
	console.error(
		`\n[schema] the schema changed without a migration${written ? `; drizzle-kit wrote:\n${written}\nReview it, name it (pnpm db:generate --name <layer>_<what>) and commit it` : ""}.`,
	);
	process.exit(1);
}
const check = spawnSync("pnpm", ["db:check"], { stdio: "inherit", shell });
process.exit(check.status ?? 1);
