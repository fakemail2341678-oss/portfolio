import type { __Pascal__Input, __Pascal__ListItem } from "../schema";

/**
 * The list row an optimistic save shows until the server's arrives (decision 0304): what
 * the client knows from the form. Times are the browser's guess, and the list shows
 * "Updated" as pending while the row is being created (the column is `serverOnly`).
 */
export function draft__Pascal__Row(id: string, input: __Pascal__Input): __Pascal__ListItem {
	return {
		id,
{{#public}}
		slug: input.slug,
{{/public}}
		title: input.title,
{{#public}}
		published: input.published,
{{/public}}
		updatedAt: new Date().toISOString(),
	};
}
