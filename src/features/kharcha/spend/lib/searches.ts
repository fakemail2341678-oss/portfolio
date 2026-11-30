import { m } from "@/paraglide/messages";
import type { SavedSearch } from "../../types";

/**
 * Spend's built-in saved searches (PLAN Task 93): always there, before the caller's own,
 * and not theirs to rename or delete. Each is a query in the search language.
 */
export const BUILT_IN_SEARCHES = [
	{ key: "this-month", query: "date:this-month", label: () => m.kharcha_search_this_month() },
	{ key: "uncategorized", query: "is:uncategorized", label: () => m.kharcha_search_uncategorized() },
	{ key: "unsettled", query: "is:unsettled", label: () => m.kharcha_search_unsettled() },
	{ key: "receipts", query: "has:receipt", label: () => m.kharcha_search_receipts() },
] as const;

/** A search as the rail and Spend list it: built-in ones first, then the caller's own. */
export type SearchLink = { key: string; name: string; query: string; own: boolean };

export const searchLinks = (own: ReadonlyArray<SavedSearch>): SearchLink[] => [
	...BUILT_IN_SEARCHES.map((each) => ({ key: each.key, name: each.label(), query: each.query, own: false })),
	...own.map((each) => ({ key: each.id, name: each.name, query: each.query, own: true })),
];

/** The search a query is, if it is one of them (the same text once trimmed). */
export const searchOf = (links: ReadonlyArray<SearchLink>, query: string): SearchLink | undefined =>
	query.trim() === "" ? undefined : links.find((each) => each.query.trim() === query.trim());

/** A saved search with its place in the caller's order: what `searchRows` holds (decision 0328). */
export type OrderedSearch = SavedSearch & { position: number };

const placed = new WeakMap<SavedSearch, OrderedSearch>();

/**
 * The search at `position` of the caller's list as a collection's row: the same row while the
 * answer keeps the search where it was, so an unchanged one keeps its identity.
 */
export function orderedSearch(search: SavedSearch, position: number): OrderedSearch {
	const known = placed.get(search);
	if (known?.position === position) return known;
	const row = { ...search, position };
	placed.set(search, row);
	return row;
}

/** Saved searches as they show: by their place, a new one (placed last) at the end. */
export const byPosition = <T extends { position: number }>(rows: ReadonlyArray<T>): T[] =>
	[...rows].sort((a, b) => a.position - b.position);

/** The order `ids` asks for, as each row's place (a move, shown before the server answers). */
export function placeAt(row: OrderedSearch, ids: ReadonlyArray<string>): void {
	row.position = ids.indexOf(row.id);
}
