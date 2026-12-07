// @vitest-environment node
import { DbProvider } from "@tanstack/react-db";
import { QueryClient } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { crudCollection } from "@/lib/crud/collection";
import { dbClientFor } from "@/lib/tanstack-db";

/**
 * A list's live rows on the server (src/components/crud/use-crud-collection.ts, decision 0373):
 * the request's DbClient renders the rows Query read and cleans up after the render. TanStack
 * DB 1.0 refuses to server-render a live query's rows unless its collection can be sent to the
 * browser; `useCrudCollection` materializes it through `client.collection`, which marks it so.
 */

type Row = { id: string; title: string };
const rowsKey = ["ssr-list", "list"] as const;
const listRows = crudCollection<Row>("ssr-list", rowsKey);

function List({ rows }: { rows: Row[] }) {
	const collection = useCrudCollection(listRows);
	const live = useLiveRows(collection, rows);
	return (
		<ul>
			{live.map((row) => (
				<li key={row.id}>{row.title}</li>
			))}
		</ul>
	);
}

describe("useLiveRows on the server", () => {
	it("renders the page's rows, then the request's DbClient cleans up", async () => {
		const queryClient = new QueryClient();
		const rows = [
			{ id: "a", title: "Alpha" },
			{ id: "b", title: "Beta" },
		];
		queryClient.setQueryData([...rowsKey, { page: 1 }], { items: rows });
		const renderFinished: Array<() => void> = [];
		const client = dbClientFor(queryClient, (listener) => renderFinished.push(listener));

		const html = renderToString(
			<DbProvider client={client}>
				<List rows={rows} />
			</DbProvider>,
		);

		expect(html).toContain("Alpha");
		expect(html).toContain("Beta");
		for (const listener of renderFinished) listener();
		await expect(client.cleanup()).resolves.toBeUndefined();
	});
});
