import type { TestCrudFormValues, TestCrudInput, TestCrudListItem } from "../schema";

/**
 * The list row an optimistic save shows until the server's arrives (decision 0304): what
 * the client knows from the form. Times are the browser's guess, and the list shows
 * "Updated" as pending while the row is being created (the column is `serverOnly`).
 * The cover comes from the form's image previews. `before` is the row as the list had
 * it (an edit keeps its first publication time).
 */
export function draftTestCrudRow(
	id: string,
	input: TestCrudInput,
	values: TestCrudFormValues,
	before?: TestCrudListItem,
): TestCrudListItem {
	const now = new Date().toISOString();
	return {
		id,
		slug: input.slug,
		title: input.title,
		status: input.status,
		price: input.price,
		tags: input.tags,
		image: values.images[0]?.preview ?? null,
		publishedAt: input.status === "published" ? (before?.publishedAt ?? now) : null,
		updatedAt: now,
	};
}
