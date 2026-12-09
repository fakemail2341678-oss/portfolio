import "@tanstack/react-start/server-only";
import { {{#public}}and, eq, {{/public}}inArray{{#localized}}, sql{{/localized}} } from "drizzle-orm";
import {
{{#public}}
	type Public__Pascal__Card,
	type Public__Pascal__Page,
	public__Pascal__CardSchema,
{{/public}}
	type __Pascal__CreateInput,
	type __Pascal__Detail,
	type __Pascal__Input,
	type __Pascal__ListItem,
	type __Pascal__Page,
	__camel__DetailSchema,
	__camel__ListItemSchema,
} from "@/features/__name__/schema";
import type { __Pascal__ListInput{{#public}}, __Pascal__PublicListInput{{/public}} } from "@/features/__name__/search";
import type { RecordAccessOf } from "@/lib/crud/access";
{{#public}}
import { m } from "@/paraglide/messages";
import {
	createdByOf,
	findOrThrow,
	insertOnce,
	isValueFree,
	listPage,
	uniqueViolation,
	updateVersioned,
} from "@/server/db/crud";
{{/public}}
{{^public}}
import { createdByOf, findOrThrow, insertOnce, listPage, updateVersioned } from "@/server/db/crud";
{{/public}}
import { allOf, textSearch } from "@/server/db/list";
import { __camel__ } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

/**
 * __Title__ data access: plain functions over an injected Drizzle database (Neon
 * in the app, PGlite in tests), built from the CRUD helpers (src/server/db/crud.ts).
 * Writes take the service's transaction. Every admin DTO carries what the caller may
 * do to it (`access`, the service's `recordAccess`, decision 0444).
 */

const WHAT = "__Title__ item";

{{#localized}}
/** Sortable fields of the admin list (__camel__List's sorts): the English title of the localized column. */
const SORT_COLUMNS = { updated: __camel__.updatedAt, title: sql`${__camel__.title}->>'en'` };
/** Searched in both languages. */
const SEARCHED = [
	sql`${__camel__.title}->>'en'`,
	sql`${__camel__.title}->>'ne'`,
	sql`${__camel__.summary}->>'en'`,
	sql`${__camel__.summary}->>'ne'`,
];
{{/localized}}
{{^localized}}
/** Sortable fields of the admin list (__camel__List's sorts). */
const SORT_COLUMNS = { updated: __camel__.updatedAt, title: __camel__.title };
const SEARCHED = [__camel__.title, __camel__.summary];
{{/localized}}

export function list__Pascal__(db: Db, input: __Pascal__ListInput, access: RecordAccessOf): Promise<__Pascal__Page> {
	return listPage(db, __camel__, {
		input,
		where: allOf(textSearch(input.q, SEARCHED)),
		sort: { columns: SORT_COLUMNS, fallback: "updated" },
		map: (rows) => rows.map((row): __Pascal__ListItem => __camel__ListItemSchema.parse({ ...row, ...access(row) })),
	});
}

export async function get__Pascal__(db: Db, id: string, access: RecordAccessOf): Promise<__Pascal__Detail> {
	const row = await findOrThrow(db, __camel__, id, WHAT);
	return __camel__DetailSchema.parse({ ...row, ...access(row) });
}

/** Who made each of these items (an own-records scope's check, decision 0444). */
export const __camel__Creators = (db: Db, ids: ReadonlyArray<string>) => createdByOf(db, __camel__, ids);
{{#public}}

/** Whether no item but `exceptId` (the one being edited) uses `slug`: the form's check while typing. */
export const isSlugFree = (db: Db, slug: string, exceptId?: string) =>
	isValueFree(db, __camel__, __camel__.slug, slug, exceptId);

/** Known save failures become user-facing errors (a taken slug on its field); anything else propagates. */
const saveError = (error: unknown) =>
	uniqueViolation(error, { __snake___slug_unique: { field: "slug", message: m.validation_slug_taken } });
{{/public}}

type WriteOptions = { userId: string; access: RecordAccessOf };

/**
 * Creates an item.
 * Call inside the service's transaction. With the client's `id`, a second send of
 * the same create finds the item its creator already made (`repeat`, decision 0304),
 * and changes nothing.
 */
export async function create__Pascal__(
	tx: Tx,
	input: __Pascal__CreateInput,
	options: WriteOptions,
): Promise<{ item: __Pascal__Detail; repeat: boolean }> {
{{#public}}
	try {
		const { row, repeat } = await insertOnce(
			tx,
			__camel__,
			{
				...input,
				createdBy: options.userId,
			},
			{ isOwn: (existing) => existing.createdBy === options.userId, what: WHAT },
		);
		return { item: __camel__DetailSchema.parse({ ...row, ...options.access(row) }), repeat };
	} catch (error) {
		throw saveError(error);
	}
{{/public}}
{{^public}}
	const { row, repeat } = await insertOnce(
		tx,
		__camel__,
		{
			...input,
			createdBy: options.userId,
		},
		{ isOwn: (existing) => existing.createdBy === options.userId, what: WHAT },
	);
	return { item: __camel__DetailSchema.parse({ ...row, ...options.access(row) }), repeat };
{{/public}}
}

/**
 * Updates an item, if it still has `version` (the `updatedAt`
 * the edit started from; otherwise a stale CONFLICT and nothing is written).
 * Returns the item before the save (for the audit summary).
 */
export async function update__Pascal__(
	tx: Tx,
	id: string,
	input: __Pascal__Input,
	options: { version: string; access: RecordAccessOf },
): Promise<{ item: __Pascal__Detail; before: __Pascal__Detail }> {
{{#public}}
	try {
		const found = await findOrThrow(tx, __camel__, id, WHAT);
		const before = __camel__DetailSchema.parse({ ...found, ...options.access(found) });
		const row = await updateVersioned(tx, __camel__, {
			id,
			version: options.version,
			set: input,
			what: WHAT,
			// Sent again after it landed: the item already holds the edit (decision 0304).
			repeat: () => true,
		});
		return { item: __camel__DetailSchema.parse({ ...row, ...options.access(row) }), before };
	} catch (error) {
		throw saveError(error);
	}
{{/public}}
{{^public}}
	const found = await findOrThrow(tx, __camel__, id, WHAT);
	const before = __camel__DetailSchema.parse({ ...found, ...options.access(found) });
	const row = await updateVersioned(tx, __camel__, {
		id,
		version: options.version,
		set: input,
		what: WHAT,
		// Sent again after it landed: the item already holds the edit (decision 0304).
		repeat: () => true,
	});
	return { item: __camel__DetailSchema.parse({ ...row, ...options.access(row) }), before };
{{/public}}
}

/** Deletes rows. `items` are the rows deleted, for the audit log. */
export async function delete__Pascal__(
	tx: Tx,
	ids: ReadonlyArray<string>,
): Promise<{ items: Array<Pick<typeof __camel__.$inferSelect, "id" | "title">> }> {
	const items = await tx
		.delete(__camel__)
		.where(inArray(__camel__.id, [...ids]))
		.returning({ id: __camel__.id, title: __camel__.title });
	return { items };
}
{{#public}}

// ---------------------------------------------------------------------------
// Public queries: ONLY published rows ever leave these functions.
// ---------------------------------------------------------------------------

const isPublished = eq(__camel__.published, true);

const publicCard = (row: typeof __camel__.$inferSelect): Public__Pascal__Card => public__Pascal__CardSchema.parse(row);

/** Newest first: a fixed order, so the public list has no sort param. */
export function listPublished__Pascal__(db: Db, input: __Pascal__PublicListInput): Promise<Public__Pascal__Page> {
	return listPage(db, __camel__, {
		input,
		where: allOf(isPublished, textSearch(input.q, SEARCHED)),
		sort: { columns: { updated: __camel__.updatedAt }, fallback: "updated" },
		map: (rows) => rows.map(publicCard),
	});
}

/** A published item by slug, or null (missing and draft look the same to the public). */
export async function getPublished__Pascal__(db: Db, slug: string): Promise<Public__Pascal__Card | null> {
	const [row] = await db
		.select()
		.from(__camel__)
		.where(and(eq(__camel__.slug, slug), isPublished));
	if (!row) return null;
	return publicCard(row);
}

/** Every published page's slug and last change (the sitemap). */
export function published__Pascal__Slugs(db: Db): Promise<Array<{ slug: string; updatedAt: Date }>> {
	return db.select({ slug: __camel__.slug, updatedAt: __camel__.updatedAt }).from(__camel__).where(isPublished);
}
{{/public}}
