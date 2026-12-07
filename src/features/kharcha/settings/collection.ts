import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { kharchaKeys } from "../keys";
import type { CategoryView, KharchaLists, MethodView, RuleView, TagView } from "../types";

/**
 * The caller's lists as TanStack DB collections (decision 0329), each out of the one lists
 * query: a new order shows at once (`position`, as the server numbers it), a deleted item
 * leaves with Undo. Pages below the shell's `<DbScope>` import them, never a route or `queries.ts`.
 */
const listOf =
	<K extends keyof KharchaLists>(list: K) =>
	(cached: unknown): KharchaLists[K] =>
		(cached as KharchaLists | undefined)?.[list] ?? [];

/** The caller's categories. */
export const categoryRows = collectionPer((userId: string) =>
	crudCollection<CategoryView>(`kharcha-categories:${userId}`, kharchaKeys.lists(userId), listOf("categories")),
);

/** The caller's tags. */
export const tagRows = collectionPer((userId: string) =>
	crudCollection<TagView>(`kharcha-tags:${userId}`, kharchaKeys.lists(userId), listOf("tags")),
);

/** The caller's payment methods. */
export const methodRows = collectionPer((userId: string) =>
	crudCollection<MethodView>(`kharcha-methods:${userId}`, kharchaKeys.lists(userId), listOf("methods")),
);

/** The caller's merchant rules, tried in order. */
export const ruleRows = collectionPer((userId: string) =>
	crudCollection<RuleView>(`kharcha-rules:${userId}`, kharchaKeys.lists(userId), listOf("rules")),
);
