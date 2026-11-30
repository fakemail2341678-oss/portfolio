import "@tanstack/react-start/server-only";
import { and, eq, inArray } from "drizzle-orm";
import {
	type __Pascal__Fields,
	type __Pascal__Input,
	type __Pascal__Item,
	type __Pascal__Paged,
	__camel__ItemSchema,
} from "@/features/__product__/__name__/schema";
import type { __Pascal__ListInput } from "@/features/__product__/__name__/search";
import { insertOnce, listPage, notFound, updateVersioned } from "@/server/db/crud";
import { allOf, textSearch } from "@/server/db/list";
import { __table__ } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

/**
 * __Product__'s __Title__ data access: SQL only, over an injected Drizzle database (Neon in
 * the app, PGlite in tests), built from the CRUD helpers (src/server/db/crud.ts). Every read
 * and write names its owner; writes take the service's transaction.
 */

const WHAT = "__Title__ row";

/** Sortable fields (__camel__List's sorts). */
const SORT_COLUMNS = { updated: __table__.updatedAt };
const SEARCHED = [__table__.title, __table__.notes];
const ownedBy = (ownerId: string) => eq(__table__.ownerId, ownerId);

export function list__Pascal__(db: Db, ownerId: string, input: __Pascal__ListInput): Promise<__Pascal__Paged> {
	return listPage(db, __table__, {
		input,
		where: allOf(ownedBy(ownerId), textSearch(input.q, SEARCHED)),
		sort: { columns: SORT_COLUMNS, fallback: "updated" },
		map: (rows) => rows.map((row): __Pascal__Item => __camel__ItemSchema.parse(row)),
	});
}

/** The owner's row, or NOT_FOUND: another user's row looks missing, its id says nothing. */
export async function getOwn__Pascal__(db: Db, ownerId: string, id: string): Promise<__Pascal__Item> {
	const [row] = await db
		.select()
		.from(__table__)
		.where(and(eq(__table__.id, id), ownedBy(ownerId)));
	if (!row) throw notFound(WHAT);
	return __camel__ItemSchema.parse(row);
}

/** Makes the row once: a repeat of the same create returns it, another user's id is a CONFLICT. */
export async function insert__Pascal__(tx: Tx, ownerId: string, input: __Pascal__Input): Promise<__Pascal__Item> {
	const { row } = await insertOnce(
		tx,
		__table__,
		{ ...input, ownerId },
		{ isOwn: (existing) => existing.ownerId === ownerId, what: WHAT },
	);
	return __camel__ItemSchema.parse(row);
}

/** Saves the fields if the row still has `version` (its `updatedAt` when the edit started); else a stale CONFLICT. */
export async function update__Pascal__(
	tx: Tx,
	id: string,
	fields: __Pascal__Fields,
	version: string,
): Promise<__Pascal__Item> {
	const row = await updateVersioned(tx, __table__, { id, version, set: fields, what: WHAT });
	return __camel__ItemSchema.parse(row);
}

/** Deletes the owner's rows among `ids` (others and missing ids are ignored); returns how many went. */
export async function delete__Pascal__(tx: Tx, ownerId: string, ids: ReadonlyArray<string>): Promise<number> {
	const rows = await tx
		.delete(__table__)
		.where(and(ownedBy(ownerId), inArray(__table__.id, [...ids])))
		.returning({ id: __table__.id });
	return rows.length;
}
