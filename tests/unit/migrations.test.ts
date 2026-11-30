import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	allowFindings,
	checkShipped,
	hashMigration,
	LINT_FROM,
	lintMigration,
	MIGRATIONS_DIR,
	migrationFiles,
	migrationNumber,
	readShipped,
	recordShipped,
} from "../../scripts/lib/migrations.ts";

/** The migrations' checks (scripts/lib/migrations.ts, `pnpm db:lint`; decision 0302). */
describe("migrations", () => {
	it("lints clean from 0059 on, and no shipped migration changed", () => {
		const findings = migrationFiles()
			.filter((file) => migrationNumber(file) >= LINT_FROM)
			.flatMap((file) =>
				lintMigration(readFileSync(join(MIGRATIONS_DIR, file), "utf8")).map((finding) => `${file}: ${finding.rule}`),
			);
		expect(findings, "pnpm db:lint says why and how to allow one").toEqual([]);
		expect(checkShipped(), "pnpm db:lint: put a shipped file back, record a new one with --ship").toEqual([]);
	});

	it("finds what breaks the release still running", () => {
		const rules = (sql: string) => lintMigration(sql).map((finding) => finding.rule);
		expect(rules(`DROP TABLE "kh_old" CASCADE;--> statement-breakpoint`)).toEqual(["ban-drop-table"]);
		expect(rules(`ALTER TABLE "tl_task" DROP COLUMN "rank";`)).toEqual(["ban-drop-column"]);
		expect(rules(`ALTER TABLE "tl_task" RENAME COLUMN "rank" TO "position";`)).toEqual(["renaming-column"]);
		expect(rules(`ALTER TABLE "tl_task" RENAME TO "tl_item";`)).toEqual(["renaming-table"]);
		expect(rules(`ALTER TABLE "tl_task" ALTER COLUMN "rank" SET DATA TYPE text;`)).toEqual(["changing-column-type"]);
		expect(rules(`ALTER TABLE "tl_task" ALTER COLUMN "rank" SET NOT NULL;`)).toEqual(["setting-not-null"]);
		expect(rules(`ALTER TABLE "tl_task" ADD COLUMN "rank" text NOT NULL;`)).toEqual(["adding-required-field"]);
		expect(rules(`DELETE FROM "tl_task";`)).toEqual(["ban-delete-rows"]);
		expect(rules(`TRUNCATE "tl_task";`)).toEqual(["ban-delete-rows"]);
	});

	it("lets the additive steps through", () => {
		const sql = [
			`CREATE TABLE "tl_label" ("id" uuid PRIMARY KEY NOT NULL, "name" text NOT NULL);--> statement-breakpoint`,
			`ALTER TABLE "tl_task" ADD COLUMN "label_id" uuid;--> statement-breakpoint`,
			`ALTER TABLE "tl_task" ADD COLUMN "weight" integer DEFAULT 0 NOT NULL;--> statement-breakpoint`,
			`ALTER TABLE "tl_task" ALTER COLUMN "type" SET DEFAULT 'task';--> statement-breakpoint`,
			`CREATE INDEX "tl_task_label_idx" ON "tl_task" USING btree ("label_id");--> statement-breakpoint`,
			`UPDATE "tl_task" SET "weight" = 1 WHERE "weight" = 0;`,
		].join("\n");
		expect(lintMigration(sql)).toEqual([]);
	});

	it("lets a statement through when the line above says why, and only for that rule and statement", () => {
		const sql = [
			"-- lint-allow ban-drop-table: Task 200 stopped reading it, one release ago",
			`DROP TABLE "kh_old";--> statement-breakpoint`,
			`DROP TABLE "kh_older";`,
		].join("\n");
		expect(lintMigration(sql)).toMatchObject([{ rule: "ban-drop-table", line: 3 }]);
		// A reason is required.
		expect(lintMigration(`-- lint-allow ban-drop-table:\nDROP TABLE "kh_old";`)).toHaveLength(1);
	});

	it("gives strip-demo's migration its reasons, and nothing else (decision 0315)", () => {
		const sql = [
			`ALTER TABLE "user" DROP CONSTRAINT "user_kh_fk";--> statement-breakpoint`,
			`DROP TABLE "kh_old" CASCADE;--> statement-breakpoint`,
			`ALTER TABLE "user" DROP COLUMN "kh_id";--> statement-breakpoint`,
			`CREATE INDEX "user_x_idx" ON "user" USING btree ("x");`,
		].join("\n");
		const allowed = allowFindings(sql, "strip-demo removed kharcha");
		expect(lintMigration(allowed)).toEqual([]);
		expect(allowed.split("\n")).toEqual([
			`ALTER TABLE "user" DROP CONSTRAINT "user_kh_fk";--> statement-breakpoint`,
			"-- lint-allow ban-drop-table: strip-demo removed kharcha",
			`DROP TABLE "kh_old" CASCADE;--> statement-breakpoint`,
			"-- lint-allow ban-drop-column: strip-demo removed kharcha",
			`ALTER TABLE "user" DROP COLUMN "kh_id";--> statement-breakpoint`,
			`CREATE INDEX "user_x_idx" ON "user" USING btree ("x");`,
		]);
	});

	it("records only the migrations a script asks for", () => {
		const dir = mkdtempSync(join(tmpdir(), "migrations-test-"));
		try {
			writeFileSync(join(dir, "0001_core_a.sql"), "SELECT 1;");
			writeFileSync(join(dir, "0002_core_mine.sql"), "SELECT 2;");
			writeFileSync(join(dir, "shipped.json"), "{}");
			const file = join(dir, "shipped.json");
			expect(recordShipped(dir, file, (name) => name.endsWith("_core_mine.sql"))).toEqual(["0002_core_mine.sql"]);
			expect(checkShipped(dir, readShipped(file))).toEqual([{ file: "0001_core_a.sql", problem: "unrecorded" }]);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("says which shipped file changed, went, or is new", () => {
		const dir = mkdtempSync(join(tmpdir(), "migrations-test-"));
		try {
			cpSync(MIGRATIONS_DIR, dir, { recursive: true });
			const shipped = readShipped();
			const [first, second] = Object.keys(shipped);
			if (!first || !second) throw new Error("expected shipped migrations");
			writeFileSync(join(dir, first), `${readFileSync(join(dir, first), "utf8")}\n-- an edit`);
			rmSync(join(dir, second));
			writeFileSync(join(dir, "9999_core_new.sql"), "SELECT 1;");
			expect(checkShipped(dir, shipped)).toEqual([
				{ file: first, problem: "edited" },
				{ file: second, problem: "missing" },
				{ file: "9999_core_new.sql", problem: "unrecorded" },
			]);
			// A Windows checkout (CRLF) hashes as CI's does.
			expect(hashMigration("a;\r\nb;")).toBe(hashMigration("a;\nb;"));
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
