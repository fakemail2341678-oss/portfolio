import { z } from "zod";
import { versionSchema } from "@/lib/concurrency";
import type { RecordScopes } from "@/lib/crud/access";
import { clientIdSchema, isoDateTime } from "@/lib/crud/schema";
import type { Paged } from "@/lib/list/paging";
{{#public}}
import { SLUG_PATTERN } from "@/lib/slug";
{{/public}}
import { {{#localized}}localizedText{{/localized}}{{^localized}}optionalText, required{{/localized}}{{#public}}, slug{{/public}} } from "@/lib/validation";

/**
 * Who may edit and delete which items (decision 0444): `all` any item, `own` only the ones the
 * user created. The service checks them, and each row says what they allow (`canEdit`, `canDelete`).
 */
export const __UPPER___SCOPES = {
	edit: { all: "__name__:update", own: "__name__:update-own" },
	delete: { all: "__name__:delete", own: "__name__:delete-own" },
} as const satisfies RecordScopes;

// ---------------------------------------------------------------------------
// Create / update: ONE schema shared by the form (client) and the server functions
// ---------------------------------------------------------------------------

export const __camel__InputSchema = z.strictObject({
{{#localized}}
	title: localizedText({ max: 120 }),
{{/localized}}
{{^localized}}
	title: required({ max: 120 }),
{{/localized}}
{{#public}}
	slug: slug(),
{{/public}}
{{#localized}}
	summary: localizedText({ max: 280, optional: true }),
{{/localized}}
{{^localized}}
	summary: optionalText({ max: 280 }),
{{/localized}}
{{#public}}
	published: z.boolean(),
{{/public}}
});
export type __Pascal__Input = z.output<typeof __camel__InputSchema>;

/** Create: the fields, and the id the client made for the item (optimistic creates, decision 0304). */
export const __camel__CreateSchema = __camel__InputSchema.extend({ id: clientIdSchema().optional() });
export type __Pascal__CreateInput = z.output<typeof __camel__CreateSchema>;

/** Update: the same fields plus which item and the version the edit started from (its `updatedAt`). */
export const __camel__UpdateSchema = __camel__InputSchema.extend({ id: z.uuid(), updatedAt: versionSchema() });

/** The admin form's values: the shared input, as typed. */
export type __Pascal__FormValues = z.input<typeof __camel__InputSchema>;
{{#public}}

/** The slug check while typing: is `slug` free for the item `id` (absent for a new one)? */
export const __camel__SlugCheckSchema = z.strictObject({
	slug: z.string().max(80).regex(SLUG_PATTERN),
	id: z.uuid().optional(),
});
{{/public}}

// ---------------------------------------------------------------------------
// DTOs: what crosses the wire. The repository parses its rows with these (dates
// become ISO strings, other columns are left out).
// ---------------------------------------------------------------------------
{{#localized}}

const text = z.object({ en: z.string(), ne: z.string() });
{{/localized}}

export const __camel__ListItemSchema = z.object({
	id: z.string(),
{{#public}}
	slug: z.string(),
{{/public}}
	title: {{#localized}}text{{/localized}}{{^localized}}z.string(){{/localized}},
{{#public}}
	published: z.boolean(),
{{/public}}
	updatedAt: isoDateTime(),
	/** What the caller may do to it (__UPPER___SCOPES): the server's answer, so the list offers only that. */
	canEdit: z.boolean(),
	canDelete: z.boolean(),
});
export type __Pascal__ListItem = z.output<typeof __camel__ListItemSchema>;
export type __Pascal__Page = Paged<__Pascal__ListItem>;

export const __camel__DetailSchema = __camel__ListItemSchema.extend({
	summary: {{#localized}}text{{/localized}}{{^localized}}z.string(){{/localized}},
	createdAt: isoDateTime(),
});
export type __Pascal__Detail = z.output<typeof __camel__DetailSchema>;
{{#public}}

// Public side (/__name__): published items only, no auth (search params in ./search.ts).

export const public__Pascal__CardSchema = z.object({
	slug: z.string(),
	title: {{#localized}}text{{/localized}}{{^localized}}z.string(){{/localized}},
	summary: {{#localized}}text{{/localized}}{{^localized}}z.string(){{/localized}},
	updatedAt: isoDateTime(),
});
export type Public__Pascal__Card = z.output<typeof public__Pascal__CardSchema>;
export type Public__Pascal__Page = Paged<Public__Pascal__Card>;
{{/public}}
