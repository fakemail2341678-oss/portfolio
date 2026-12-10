/**
 * The migrations' own checks (docs/guides/database.md, "Migrations"; decision 0302): a lint of
 * the SQL a migration runs, the record of shipped files, and a copy of the migrations folder
 * cut at one migration for upgrade tests. Plain Node: `pnpm db:lint` runs it, and so do
 * tests/unit/migrations.test.ts and tests/server/migrations-upgrade.test.ts.
 *
 * Squawk was the plan's first choice. Its rules assume a migration can run outside a
 * transaction (`create index concurrently`, `not valid` then `validate` in a second one);
 * Drizzle's migrator runs every pending migration in one transaction, where neither works. These
 * rules keep squawk's names for what does apply.
 */
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The folder of the migrations. */
export const MIGRATIONS_DIR = "drizzle";
/** The record of shipped migrations: a file's hash, written in the commit that adds it. */
export const SHIPPED_FILE = "drizzle/shipped.json";
/** The lint applies from this migration on; the ones before shipped as they are. */
export const LINT_FROM = 59;

/** A rule of `pnpm db:lint`. */
export type LintRule =
	| "ban-drop-table"
	| "ban-drop-column"
	| "renaming-table"
	| "renaming-column"
	| "changing-column-type"
	| "setting-not-null"
	| "adding-required-field"
	| "ban-delete-rows";

/** One statement a lint rule refused, with its line and why. */
export type LintFinding = { rule: LintRule; line: number; statement: string; message: string };

// learn:start rules
/** What each rule finds, and why it is dangerous while the previous release still runs. */
const RULES: ReadonlyArray<{ rule: LintRule; test: RegExp; message: string; unless?: RegExp }> = [
	{
		rule: "ban-drop-table",
		test: /^drop\s+table\b/i,
		message: "drops a table: only after a release that no longer reads it, with the owner's word",
	},
	{
		rule: "ban-drop-column",
		test: /^alter\s+table\b.*\bdrop\s+column\b/is,
		message: "drops a column: only after a release that no longer reads it, with the owner's word",
	},
	{
		rule: "renaming-table",
		test: /^alter\s+table\b.*\brename\s+to\b/is,
		message: "renames a table: the running release still uses the old name. Add, copy, drop later",
	},
	{
		rule: "renaming-column",
		test: /^alter\s+table\b.*\brename\s+(column\s+)?"?\w+"?\s+to\b/is,
		message: "renames a column: the running release still uses the old name. Add, backfill, drop later",
	},
	{
		rule: "changing-column-type",
		test: /^alter\s+table\b.*\balter\s+column\s+"?\w+"?\s+(set\s+data\s+)?type\b/is,
		message: "changes a column's type: rewrites the table under a lock, and may break the running release",
	},
	{
		rule: "setting-not-null",
		test: /^alter\s+table\b.*\balter\s+column\b.*\bset\s+not\s+null\b/is,
		message: "sets NOT NULL: fails on any null and scans the table. Backfill first, in an earlier migration",
	},
	{
		rule: "adding-required-field",
		test: /^alter\s+table\b.*\badd\s+column\b.*\bnot\s+null\b/is,
		unless: /\bdefault\b|\bgenerated\b/i,
		message:
			"adds a NOT NULL column with no default: fails on a table with rows. Give it a default, or add it nullable",
	},
	{
		rule: "ban-delete-rows",
		test: /^(delete\s+from|truncate)\b/i,
		message: "deletes rows: data the owner can't get back. Say what goes and why",
	},
];

/** `-- lint-allow <rule>: <reason>` on the lines above a statement lets that rule pass for it. */
const ALLOW = /^--\s*lint-allow\s+([a-z-]+)\s*:\s*(\S.*)$/;
// learn:end rules

/** The statements of a migration (split at Drizzle's breakpoints and at `;`), each with its line and allows. */
function statements(sql: string): Array<{ text: string; line: number; allowed: Set<string> }> {
	const found: Array<{ text: string; line: number; allowed: Set<string> }> = [];
	let text = "";
	let start = 0;
	let allowed = new Set<string>();
	const lines = sql.split(/\r?\n/);
	for (const [index, raw] of lines.entries()) {
		const line = raw.replace(/-->\s*statement-breakpoint/g, "").trim();
		const allow = ALLOW.exec(line);
		if (allow?.[1]) {
			allowed.add(allow[1]);
			continue;
		}
		if (line.startsWith("--") || line === "") continue;
		if (text === "") start = index + 1;
		text += `${line} `;
		if (line.endsWith(";")) {
			found.push({ text: text.trim(), line: start, allowed });
			text = "";
			allowed = new Set();
		}
	}
	if (text.trim()) found.push({ text: text.trim(), line: start, allowed });
	return found;
}

/** What in `sql` is dangerous to run while the previous release still serves, unless allowed with a reason. */
export function lintMigration(sql: string): LintFinding[] {
	const findings: LintFinding[] = [];
	for (const statement of statements(sql)) {
		for (const { rule, test, message, unless } of RULES) {
			if (!test.test(statement.text) || unless?.test(statement.text) || statement.allowed.has(rule)) continue;
			findings.push({ rule, line: statement.line, statement: statement.text.slice(0, 120), message });
		}
	}
	return findings;
}

/**
 * `sql` with `-- lint-allow <rule>: <reason>` above each statement the lint finds, for a
 * destructive migration whose reason holds for all of it: `pnpm strip-demo`'s, which drops the
 * removed layers' tables in a project no release has used yet (decision 0315).
 */
export function allowFindings(sql: string, reason: string): string {
	const lines = sql.split("\n");
	const rules = new Map<number, Set<LintRule>>();
	for (const finding of lintMigration(sql)) {
		const set = rules.get(finding.line) ?? new Set<LintRule>();
		set.add(finding.rule);
		rules.set(finding.line, set);
	}
	// From the last statement up, so the earlier lines keep their numbers.
	for (const [line, set] of [...rules].sort(([a], [b]) => b - a)) {
		lines.splice(line - 1, 0, ...[...set].map((rule) => `-- lint-allow ${rule}: ${reason}`));
	}
	return lines.join("\n");
}

/** The migration files, in order: `NNNN_<name>.sql`. */
export const migrationFiles = (dir = MIGRATIONS_DIR): string[] =>
	readdirSync(dir)
		.filter((name) => /^\d{4}_.+\.sql$/.test(name))
		.sort();

/** A migration file's number (`0042_core_x.sql` gives 42). */
export const migrationNumber = (file: string): number => Number(file.slice(0, 4));

/** A file's hash, its line endings made \n first (a Windows checkout must hash as CI's does). */
export const hashMigration = (sql: string): string =>
	createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");

/** The shipped migrations' recorded hashes, by file. */
export const readShipped = (file = SHIPPED_FILE): Record<string, string> =>
	JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;

// learn:start shipped
/** A shipped migration that changed, went missing, or was never recorded. */
export type ShippedProblem = { file: string; problem: "edited" | "missing" | "unrecorded" };

/** Shipped files that changed or went, and new files not recorded yet. */
export function checkShipped(dir = MIGRATIONS_DIR, shipped = readShipped()): ShippedProblem[] {
	const problems: ShippedProblem[] = [];
	const files = migrationFiles(dir);
	for (const [file, hash] of Object.entries(shipped)) {
		if (!files.includes(file)) problems.push({ file, problem: "missing" });
		// nosemgrep: ajinabraham.njsscan.crypto.timing_attack_node.node_timing_attack -- compares a migration's hash with the recorded one, no secret
		else if (hashMigration(readFileSync(join(dir, file), "utf8")) !== hash) problems.push({ file, problem: "edited" });
	}
	for (const file of files) if (!(file in shipped)) problems.push({ file, problem: "unrecorded" });
	return problems;
}
// learn:end shipped

/**
 * Records every unrecorded migration file's hash (or only those `only` accepts): run in the commit
 * that adds a migration, once it is final. The scripts that write a migration of their own
 * (`pnpm new:feature`, `pnpm strip-demo`) record just theirs (decision 0315).
 */
export function recordShipped(
	dir = MIGRATIONS_DIR,
	file = SHIPPED_FILE,
	only: (name: string) => boolean = () => true,
): string[] {
	const shipped = readShipped(file);
	const added: string[] = [];
	for (const name of migrationFiles(dir)) {
		if (name in shipped || !only(name)) continue;
		shipped[name] = hashMigration(readFileSync(join(dir, name), "utf8"));
		added.push(name);
	}
	writeFileSync(file, `${JSON.stringify(shipped, null, "\t")}\n`);
	return added;
}

/**
 * A copy of the migrations folder whose journal stops before `tag` (or, with `{ through: true }`,
 * after it), for an upgrade test: migrate the copy, write rows, then migrate the real folder.
 * Call `remove()` when done.
 */
export function migrationsUntil(tag: string, { through = false, dir = MIGRATIONS_DIR } = {}) {
	const folder = mkdtempSync(join(tmpdir(), "migrations-"));
	cpSync(dir, folder, { recursive: true });
	const journalPath = join(folder, "meta", "_journal.json");
	const journal = JSON.parse(readFileSync(journalPath, "utf8")) as { entries: Array<{ tag: string }> };
	const index = journal.entries.findIndex((entry) => entry.tag === tag);
	if (index < 0) throw new Error(`No migration ${tag} in ${dir}`);
	journal.entries = journal.entries.slice(0, through ? index + 1 : index);
	writeFileSync(journalPath, JSON.stringify(journal));
	return { folder, remove: () => rmSync(folder, { recursive: true, force: true }) };
}

/** The journal's tags, in order. */
export const migrationTags = (dir = MIGRATIONS_DIR): string[] =>
	(
		JSON.parse(readFileSync(join(dir, "meta", "_journal.json"), "utf8")) as { entries: Array<{ tag: string }> }
	).entries.map((entry) => entry.tag);
