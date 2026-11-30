import { QueryClient, queryOptions } from "@tanstack/react-query";
import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createCrudKeys } from "@/lib/crud/keys";
import { listLoader, listSearch, loadDetailOr404, titleHead } from "@/lib/crud/route";
import { AppError } from "@/lib/errors";
import { feedQueryOptions, loadFeed } from "@/lib/list/feed";
import type { CursorPage } from "@/lib/list/paging";
import { searchParam } from "@/lib/list/params";
import { createPreferencesStore, DEFAULT_PREFERENCES } from "@/lib/stores/preferences";

/**
 * A CRUD section's route values (src/lib/crud/route.ts, keys.ts) and a feed's reads
 * (src/lib/list/feed.ts): what the loaders put in the cache, when they wait, and what a
 * missing record becomes (Part 9 Task 123).
 */

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("createCrudKeys", () => {
	it("nests every key under the feature's name", () => {
		const keys = createCrudKeys<{ page: number }>("projects");
		expect(keys.all).toEqual(["projects"]);
		expect(keys.lists()).toEqual(["projects", "list"]);
		expect(keys.list({ page: 2 })).toEqual(["projects", "list", { page: 2 }]);
		expect(keys.details()).toEqual(["projects", "detail"]);
		expect(keys.detail("id-1")).toEqual(["projects", "detail", "id-1"]);
	});
});

describe("listSearch", () => {
	it("validates with the schema and strips the defaults from links", () => {
		const schema = z.object({ q: searchParam(), page: z.number().default(1) });
		const route = listSearch(schema, { q: "", page: 1, sort: undefined });
		expect(route.validateSearch).toBe(schema);
		const [strip] = route.search.middlewares;
		const next = () => ({ q: "", page: 1, other: "kept" });
		expect(strip?.({ search: { q: "", page: 1 }, next } as never)).toEqual({ other: "kept" });
	});
});

describe("listLoader", () => {
	const pageOf = (input: { q: string; pageSize: number }) =>
		queryOptions({
			queryKey: ["things", "list", input],
			queryFn: async () => ({ items: [input.q], size: input.pageSize }),
		});

	it("fills the page size from the URL, else the saved preference, and waits when entering", async () => {
		const queryClient = client();
		const preferences = createPreferencesStore(DEFAULT_PREFERENCES);
		preferences.setState((state) => ({ ...state, tables: { things: { pageSize: 50 } } }));
		const also = vi.fn(async () => {});
		await listLoader(
			{ context: { queryClient, preferences }, deps: { q: "a" }, cause: "enter" },
			{ tableId: "things", query: pageOf, also },
		);
		expect(queryClient.getQueryData(["things", "list", { q: "a", pageSize: 50 }])).toEqual({ items: ["a"], size: 50 });
		expect(also).toHaveBeenCalledWith(queryClient);
		await listLoader(
			{ context: { queryClient, preferences }, deps: { q: "b", pageSize: 10 }, cause: "preload" },
			{ tableId: "things", query: pageOf },
		);
		expect(queryClient.getQueryData(["things", "list", { q: "b", pageSize: 10 }])).toEqual({ items: ["b"], size: 10 });
	});

	it("only starts the read when the search changes on the page", async () => {
		const queryClient = client();
		let release = () => {};
		const read = vi.fn(() => new Promise<{ items: string[] }>((resolve) => (release = () => resolve({ items: [] }))));
		const started = listLoader(
			{
				context: { queryClient, preferences: createPreferencesStore(DEFAULT_PREFERENCES) },
				deps: { q: "c" },
				cause: "stay",
			},
			{
				tableId: "things",
				query: (input: { q: string; pageSize: number }) =>
					queryOptions({ queryKey: ["things", "list", input], queryFn: read }),
			},
		);
		await expect(started).resolves.toBeUndefined();
		expect(read).toHaveBeenCalledTimes(1);
		release();
	});
});

describe("loadDetailOr404", () => {
	it("gives the record, the router's 404 for NOT_FOUND, and rethrows anything else", async () => {
		const queryClient = client();
		const found = queryOptions({ queryKey: ["things", "detail", "1"], queryFn: async () => ({ id: "1" }) });
		expect(await loadDetailOr404(queryClient, found)).toEqual({ id: "1" });

		const missing = queryOptions({
			queryKey: ["things", "detail", "2"],
			queryFn: async (): Promise<{ id: string }> => {
				throw new AppError("NOT_FOUND", "Thing not found");
			},
		});
		expect(isNotFound(await loadDetailOr404(queryClient, missing).catch((error: unknown) => error))).toBe(true);

		const refused = queryOptions({
			queryKey: ["things", "detail", "3"],
			queryFn: async (): Promise<{ id: string }> => {
				throw new AppError("FORBIDDEN", "No");
			},
		});
		await expect(loadDetailOr404(queryClient, refused)).rejects.toMatchObject({ code: "FORBIDDEN" });
	});
});

describe("titleHead", () => {
	it("titles an admin page with the site's name", () => {
		const head = titleHead(() => "Projects")();
		expect(head.meta[0]?.title).toMatch(/^Projects/);
	});
});

describe("a feed", () => {
	type Item = { id: number };
	const pages: Record<string, CursorPage<Item>> = {
		first: { items: [{ id: 1 }, { id: 2 }], nextCursor: "c2" },
		c2: { items: [{ id: 3 }], nextCursor: null },
	};
	const read = vi.fn(
		async (input: { kind: string; after?: string | undefined }) => pages[input.after ?? "first"] as CursorPage<Item>,
	);

	it("reads its first page from the search's cursor and each next one from the last page's", async () => {
		const queryClient = client();
		const options = feedQueryOptions({ queryKey: ["events", "feed", { kind: "all" }], search: { kind: "all" }, read });
		await loadFeed(queryClient, options, "enter");
		expect(read).toHaveBeenLastCalledWith({ kind: "all", after: undefined });
		const data = queryClient.getQueryData<{ pages: CursorPage<Item>[] }>(options.queryKey);
		expect(data?.pages[0]?.items).toHaveLength(2);
		expect(options.getNextPageParam?.(pages.first as CursorPage<Item>, [], undefined, [])).toBe("c2");
		expect(options.getNextPageParam?.(pages.c2 as CursorPage<Item>, [], "c2", [])).toBeUndefined();
	});

	it("starts a link's feed at its cursor, and only starts the read when the search changes on the page", async () => {
		const queryClient = client();
		const options = feedQueryOptions({
			queryKey: ["events", "feed", { kind: "all", after: "c2" }],
			search: { kind: "all", after: "c2" },
			read,
		});
		expect(loadFeed(queryClient, options, "stay")).toBeUndefined();
		await vi.waitFor(() => expect(read).toHaveBeenLastCalledWith({ kind: "all", after: "c2" }));
	});
});
