import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/server/db/types";
import { searchTasks } from "@/server/taskline/search/repository"; // @taskline
import { DEMO_SEEDS } from "../../scripts/seed/index.ts";
import { runSeed, type SeedQuery } from "../../scripts/seed/kit.ts";
import { LISTS } from "../utils/db-lists";
import { createTestDb } from "../utils/test-db";

/**
 * `pnpm db:explain` (decision 0303): every list's and search's SQL, run with EXPLAIN ANALYZE on the
 * volume seed. A query fails when it takes longer than its time budget, or when it is a page (it has
 * a LIMIT) and reads a big table from end to end (a sequential scan) that `SCANS` doesn't allow with
 * a reason: the index it needs is missing. A total or a sum reads the rows it counts, and a search
 * (the lists' `q`) may read every row, so neither is a page's problem; their times are still
 * budgeted, and a typo search over 100 ms is a list missing its trigram indexes (decision 0377). `pnpm test` runs it on 2,000 rows a list and checks the plans;
 * `pnpm db:explain` runs it on 20,000, checks the times too and prints every query's time.
 */
const SIZE = Number(process.env.DB_EXPLAIN_SIZE ?? 2_000);
const TIMED = process.env.DB_EXPLAIN === "1";
/** One query's budget on PGlite (Postgres in WebAssembly, slower than Neon's), at 20,000 rows a list. */
const TIME_BUDGET_MS = 100;

/** Sequential scans of big tables that are right, with why. Keyed `<case>: <table>`. */
const SCANS: Readonly<Record<string, string>> = {
	// taskline:start
	"taskline tasks: tl_task":
		"the volume's tasks are all in V1, so its page is the whole table, ordered by each status's position (no index orders by a join); tl_task_number_unique serves a project with fewer",
	// taskline:end
	// kharcha:start
	"kharcha spend: kh_expense":
		"the volume's expenses are all Asha's, so her page of them is the whole table; kh_expense_share_person_idx serves a person with fewer",
	"kharcha spend: kh_expense_share": "as kh_expense: every share is Asha's",
	// kharcha:end
};

type Case = { name: string; run: (db: Db) => Promise<unknown> };

type PlanNode = {
	"Node Type": string;
	"Relation Name"?: string;
	Plans?: PlanNode[];
};

const scannedTables = (node: PlanNode): string[] => [
	...(node["Node Type"] === "Seq Scan" && node["Relation Name"] ? [node["Relation Name"]] : []),
	...(node.Plans ?? []).flatMap(scannedTables),
];

describe(`the lists' and searches' plans on ${SIZE.toLocaleString("en")} rows a list`, () => {
	let testDb: Awaited<ReturnType<typeof createTestDb>>;
	/** Tables with at least half the volume's rows: a full read of one is what an index avoids. */
	let big: Set<string>;
	const cases: Case[] = [
		...LISTS.map((list) => ({ name: list.name, run: (db: Db) => list.run(db, 50) })),
		...LISTS.map((list) => ({ name: `${list.name} search`, run: (db: Db) => list.run(db, 50, "volume 12") })),
		// A misspelt word no row holds (decision 0377): every row is measured for similarity unless an index narrows them.
		...LISTS.map((list) => ({ name: `${list.name} typo search`, run: (db: Db) => list.run(db, 50, "Kathmndu") })),
	];

	beforeAll(async () => {
		testDb = await createTestDb();
		const query: SeedQuery = async (sql, params) => {
			const result = await testDb.client.query<Record<string, unknown>>(sql, params);
			return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
		};
		const passwordHash = await hashPassword("explain-password-123");
		for (const seed of DEMO_SEEDS) await runSeed(seed, { query, passwordHash }, { volume: SIZE });
		// A vacuum too, as autovacuum would: rows written after a GIN index was made wait in its pending
		// list until one, and the planner, costing that list, reads the table instead (decision 0377).
		await testDb.client.exec("vacuum analyze");
		const { rows } = await testDb.client.query<{ name: string }>(
			"select relname as name from pg_stat_user_tables where n_live_tup >= $1",
			[SIZE / 2],
		);
		big = new Set(rows.map((row) => row.name));
		// taskline:start
		const project = await testDb.client.query<{ id: string }>(`select "id" from "tl_project" where "key" = 'V1'`);
		const projectId = project.rows[0]?.id ?? "";
		cases.push({
			name: "taskline task search",
			run: (db) => searchTasks(db, [projectId], "volume 12", { limit: 20, offset: 0 }),
		});
		cases.push({
			name: "taskline task typo search",
			run: (db) => searchTasks(db, [projectId], "Kathmndu", { limit: 20, offset: 0 }),
		});
		// taskline:end
	}, 300_000);
	afterAll(() => testDb?.close());

	it("every query is within its time and reads no big table whole without a reason", { timeout: 300_000 }, async () => {
		const report: string[] = [];
		const problems: string[] = [];
		for (const each of cases) {
			const { withParams } = await testDb.countQueries(() => each.run(testDb.db));
			for (const [index, sent] of withParams.entries()) {
				const { rows } = await testDb.client.query<{
					"QUERY PLAN": Array<{ Plan: PlanNode; "Execution Time": number }>;
				}>(`explain (analyze, format json) ${sent.sql}`, sent.params);
				const plan = rows[0]?.["QUERY PLAN"][0];
				if (!plan) continue;
				const ms = plan["Execution Time"];
				const scans = scannedTables(plan.Plan).filter((table) => big.has(table));
				const page = /\blimit \$\d+/i.test(sent.sql) && !each.name.endsWith(" search");
				const unexplained = page ? scans.filter((table) => !SCANS[`${each.name}: ${table}`]) : [];
				report.push(
					`${`${each.name} #${index + 1}`.padEnd(34)} ${ms.toFixed(1).padStart(7)} ms${scans.length ? `  scans ${scans.join(", ")}` : ""}`,
				);
				if (unexplained.length)
					problems.push(`${each.name} #${index + 1} reads ${unexplained.join(", ")} whole:\n${sent.sql}`);
				if (TIMED && ms > TIME_BUDGET_MS)
					problems.push(`${each.name} #${index + 1} took ${ms.toFixed(1)} ms:\n${sent.sql}`);
			}
		}
		// The report is the command's output (pnpm db:explain).
		if (TIMED) process.stdout.write(`\n${report.join("\n")}\n\n`);
		expect(problems, problems.join("\n\n")).toEqual([]);
	});
});
