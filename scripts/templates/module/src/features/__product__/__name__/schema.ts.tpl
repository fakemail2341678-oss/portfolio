import { z } from "zod";
import { versionSchema } from "@/lib/concurrency";
import { clientIdSchema, isoDateTime } from "@/lib/crud/schema";
import type { Paged } from "@/lib/list/paging";
import { optionalText, required } from "@/lib/validation";

// ---------------------------------------------------------------------------
// Inputs: ONE schema shared by the form (client) and the server functions
// ---------------------------------------------------------------------------

/** What the form sends. */
export const __camel__FieldsSchema = z.strictObject({
	title: required({ max: 120 }),
	notes: optionalText({ max: 2000 }),
});
export type __Pascal__Fields = z.output<typeof __camel__FieldsSchema>;
export type __Pascal__FormValues = z.input<typeof __camel__FieldsSchema>;

/** A new row: the form's optimistic save sends an id made on the client, so sending it twice makes one row. */
export const __camel__InputSchema = __camel__FieldsSchema.extend({ id: clientIdSchema().optional() });
export type __Pascal__Input = z.output<typeof __camel__InputSchema>;

/** An edit: the row and the version it started from (its `updatedAt`). */
export const __camel__UpdateSchema = __camel__FieldsSchema.extend({ id: z.uuid(), updatedAt: versionSchema() });
export type __Pascal__Update = z.output<typeof __camel__UpdateSchema>;

// ---------------------------------------------------------------------------
// DTOs: what crosses the wire. The repository parses its rows with these.
// ---------------------------------------------------------------------------

export const __camel__ItemSchema = z.object({
	id: z.string(),
	title: z.string(),
	notes: z.string(),
	updatedAt: isoDateTime(),
});
export type __Pascal__Item = z.output<typeof __camel__ItemSchema>;
export type __Pascal__Paged = Paged<__Pascal__Item>;
