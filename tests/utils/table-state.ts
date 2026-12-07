import type { TestClient } from "./test-postgres.ts";

/** A table's rows over its columns: a count and a digest that does not depend on their order. */
export type TableState = { columns: string; rows: number; digest: string };

/** Every public table's name with its written columns (generated ones left out), quoted. */
export async function tableColumns(client: Pick<TestClient, "query">): Promise<Map<string, string>> {
	const { rows } = await client.query<{ name: string; columns: string }>(
		`select quote_ident(table_name) as name, string_agg(quote_ident(column_name), ', ' order by column_name) as columns
		 from information_schema.columns where table_schema = 'public' and is_generated = 'NEVER' group by table_name`,
	);
	return new Map(rows.map((row) => [row.name, row.columns]));
}

/**
 * Every table's rows over `columns` (tableColumns' map), as a count and a digest: two databases
 * with the same rows, in any order, have the same states. The upgrade test and the seeds' test
 * compare them.
 */
export async function tableStates(
	client: Pick<TestClient, "query">,
	columnsOf: Map<string, string>,
): Promise<Map<string, TableState>> {
	const found = new Map<string, TableState>();
	for (const [name, columns] of columnsOf) {
		const { rows } = await client.query<{ rows: number; digest: string | null }>(
			`select count(*)::int as rows, md5(string_agg(row_text, '|' order by row_text)) as digest
			 from (select (row(${columns}))::text as row_text from public.${name}) as t`,
		);
		found.set(name, { columns, rows: rows[0]?.rows ?? 0, digest: rows[0]?.digest ?? "" });
	}
	return found;
}
