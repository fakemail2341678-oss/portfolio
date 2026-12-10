import "@tanstack/react-start/server-only";
import { type AnyColumn, and, eq, inArray, is, ne, or, SQL, sql } from "drizzle-orm";
import type { AnyPgColumn, PgTable, PgUpdateSetSource } from "drizzle-orm/pg-core";
import { z } from "zod";
import { staleError } from "@/lib/concurrency";
import { AppError, internalError } from "@/lib/errors";
import type { Paged } from "@/lib/list/paging";
import { type AuditActor, type AuditEntry, recordAudit } from "@/server/audit/record";
import { sameVersion } from "./concurrency";
import { countRows, orderBySort, paginate } from "./list";
import { inTransaction } from "./transaction";
import type { Db, Tx } from "./types";

/**
 * The repository side of the CRUD standard (docs/guides/crud.md, decision 0173):
 * one helper per rule, so every feature reads, saves and audits the same way.
 * Lists build their `where` from ./list.ts and hand it to `listPage`.
 */

/** A table with a text or uuid `id` primary key. */
type WithId = PgTable & { id: AnyPgColumn };
/** …and an `updatedAt` kept by Drizzle's `$onUpdate`: the version an edit started from (0122). */
type Versioned = WithId & { updatedAt: AnyPgColumn };
type RowOf<T extends PgTable> = T["$inferSelect"];
/** …that remembers who made each row: a `createdBy` user id (Test CRUD's and every generated feature's tables). */
type Owned = WithId & { createdBy: AnyPgColumn };

// learn:start find
/** The record doesn't exist (or isn't visible to this caller): a 404 for pages, NOT_FOUND for functions. */
export const notFound = (what: string) => new AppError("NOT_FOUND", `${what} not found`);

/** The row with this id, or NOT_FOUND. */
export async function findOrThrow<T extends WithId>(db: Db, table: T, id: string, what: string): Promise<RowOf<T>> {
	const [row] = (await db
		.select()
		.from(table as PgTable)
		.where(eq(table.id, id))) as RowOf<T>[];
	if (!row) throw notFound(what);
	return row;
}
// learn:end find

/**
 * A settings table's one row (decision 0312: Marquee, Chaal and Kharcha each wrote this).
 * The migration inserts it; a database that lost it gets it back with the columns'
 * defaults, and of two callers making it at once both read the one that landed.
 */
export async function singletonRow<T extends WithId>(db: Db, table: T, id: number, what: string): Promise<RowOf<T>> {
	const read = async () =>
		(
			(await db
				.select()
				.from(table as PgTable)
				.where(eq(table.id, id))) as RowOf<T>[]
		)[0];
	const row = await read();
	if (row) return row;
	const [made] = (await db
		.insert(table as PgTable)
		.values({ id } as PgTable["$inferInsert"])
		.onConflictDoNothing()
		.returning()) as RowOf<T>[];
	if (made) return made;
	const again = await read();
	if (!again) throw notFound(what);
	return again;
}

/**
 * One page of a single-table list: count, clamp the page, read it in `sort`
 * order (the id breaks ties), then `map` the page's rows to items in one go (so
 * related data is one query per page, not per row).
 *
 *   return listPage(db, projects, {
 *     input, where: allOf(textSearch(input.q, [projects.title])),
 *     sort: { columns: { title: projects.title, updated: projects.updatedAt }, fallback: "updated" },
 *     map: (rows) => rows.map((row) => projectListItemSchema.parse(row)),
 *   });
 */
// learn:start list-page
export async function listPage<T extends WithId, Field extends string, Item>(
	db: Db,
	table: T,
	options: {
		input: { page: number; pageSize: number; sort: string };
		where: SQL | undefined;
		sort: { columns: Readonly<Record<Field, AnyColumn | SQL>>; fallback: NoInfer<Field> };
		map: (rows: RowOf<T>[]) => Item[] | Promise<Item[]>;
	},
): Promise<Paged<Item>> {
	const order = orderBySort(options.input.sort, options.sort.columns, {
		tiebreaker: table.id,
		fallback: options.sort.fallback,
	});
	const page = await paginate(
		options.input,
		{
			count: () => countRows(db, table, options.where),
			rows: ({ limit, offset }) =>
				db
					.select()
					.from(table as PgTable)
					.where(options.where)
					.orderBy(...order)
					.limit(limit)
					.offset(offset) as Promise<RowOf<T>[]>,
		},
		(row) => row,
	);
	return { ...page, items: await options.map(page.items) };
}
// learn:end list-page

/**
 * Inserts a row once (decision 0304): a create that brings the client's id (`clientIdSchema`)
 * can be sent again after an unknown failure, and the second time finds its row. `isOwn`
 * says whether an existing row with that id is this caller's (its creator): then it is
 * returned as a repeat (`repeat: true`, so the caller audits and announces nothing twice);
 * anyone else's is a CONFLICT. Without an id it is a plain insert. Other unique
 * constraints still raise, for `uniqueViolation` to map.
 */
// learn:start insert-once
export async function insertOnce<T extends WithId>(
	db: Db,
	table: T,
	values: T["$inferInsert"],
	{ isOwn, what }: { isOwn: (row: RowOf<T>) => boolean; what: string },
): Promise<{ row: RowOf<T>; repeat: boolean }> {
	const id = (values as { id?: unknown }).id;
	const insert = db.insert(table as PgTable).values(values as PgTable["$inferInsert"]);
	const [row] = (await (id === undefined
		? insert.returning()
		: insert.onConflictDoNothing({ target: table.id }).returning())) as RowOf<T>[];
	if (row) return { row, repeat: false };
	const [existing] = (await db
		.select()
		.from(table as PgTable)
		.where(eq(table.id, id as string))) as RowOf<T>[];
	if (!existing) throw internalError(`${what}: insert returned no row`);
	if (!isOwn(existing)) throw new AppError("CONFLICT", `${what}: the id is taken`);
	return { row: existing, repeat: true };
}
// learn:end insert-once

/**
 * The row with this id, or null: what a create that brings the browser's id finds when it was
 * sent again after a lost answer (decisions 0305, 0324). The service looks this up before its
 * checks (a quota, a count would refuse the repeat) and decides whether the row is the caller's.
 *
 * @public
 */
export async function rowById<T extends WithId>(db: Db, table: T, id: string): Promise<RowOf<T> | null> {
	const [row] = (await db
		.select()
		.from(table as PgTable)
		.where(eq(table.id, id))) as RowOf<T>[];
	return row ?? null;
}

/**
 * Who made each of the rows with these ids (`createdBy`, null once that account is gone); ids
 * that match no row have no entry. What `assertOwnRecords` checks for an own-records scope
 * (decision 0444): a repository wraps it for its table.
 */
export async function createdByOf<T extends Owned>(db: Db, table: T, ids: ReadonlyArray<string>) {
	if (ids.length === 0) return [];
	const rows = (await db
		.select({ createdBy: table.createdBy })
		.from(table as PgTable)
		.where(inArray(table.id, [...ids]))) as Array<{ createdBy: string | null }>;
	return rows.map((row) => row.createdBy);
}

/**
 * The rows of a raw SQL read (`sql\`select …\``), each checked against `row` (decision 0327).
 * `db.execute` answers with an untyped result on every driver, so a cast would hide a renamed
 * column or a number read as text. Use it where the query builder can't say the query (a union,
 * a group by an expression). Postgres sends `sum`, `count` and `bigint` as text: a total is
 * `z.coerce.number()`.
 *
 *   const rows = await sqlRows(db, sql`select … as total … group by 1`, z.object({ total: z.coerce.number() }));
 */
export async function sqlRows<Row extends z.ZodType>(db: Db, query: SQL, row: Row): Promise<Array<z.infer<Row>>> {
	return z.object({ rows: z.array(row) }).parse(await db.execute(query)).rows;
}

/**
 * Inserts a create's row for a service that looked its repeat up first (`rowById`, decision
 * 0324): the same create sent twice at once makes one row. The second waits for the first,
 * finds the id taken and writes nothing, which is a CONFLICT with reason `retry`: the browser
 * sends it again, and it then finds the row. Without an id it is a plain insert.
 *
 * @public
 */
export async function insertById<T extends WithId>(
	db: Db,
	table: T,
	values: T["$inferInsert"],
	what: string,
): Promise<RowOf<T>> {
	const id = (values as { id?: unknown }).id;
	const insert = db.insert(table as PgTable).values(values as PgTable["$inferInsert"]);
	const [row] = (await (id === undefined
		? insert.returning()
		: insert.onConflictDoNothing({ target: table.id }).returning())) as RowOf<T>[];
	if (row) return row;
	if (id !== undefined) throw new AppError("CONFLICT", `${what}: the same create is being saved`, { reason: "retry" });
	throw internalError(`${what}: insert returned no row`);
}

/**
 * Whether `row` already holds every plain value of `set`: an edit sent again after it
 * landed (its answer was lost) finds a newer version but nothing to change. Values the
 * server computes (SQL, times) aren't compared; arrays and objects compare as JSON with
 * their keys in order, since a `jsonb` column gives its keys back in its own order (by
 * length, then bytes), not the order they were sent in.
 */
function holds(row: Record<string, unknown>, set: Record<string, unknown>): boolean {
	return Object.entries(set).every(([key, value]) => {
		if (value === undefined || value instanceof Date || is(value, SQL)) return true;
		const current = row[key];
		if (value === null || typeof value !== "object") return current === value;
		return sortedJson(current) === sortedJson(value);
	});
}

/** JSON with every object's keys sorted, so two equal values print the same whatever their keys' order. */
const sortedJson = (value: unknown): string =>
	JSON.stringify(value, (_key, each: unknown) =>
		each && typeof each === "object" && !Array.isArray(each)
			? Object.fromEntries(Object.entries(each).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
			: each,
	);

/**
 * How an edit recognises itself sent again (decision 0304): given the row as it is now,
 * whether everything the edit changes outside `set` (its child rows: images, items) is
 * already as the edit wants it. `() => true` when `set` is the whole edit. Without it a
 * versioned edit is never a repeat, only stale.
 */
export type RepeatCheck<Row> = (current: Row) => boolean | Promise<boolean>;

/**
 * After an UPDATE matched no row: the row as the edit wanted it (a repeat, returned), or
 * NOT_FOUND (deleted), or a stale CONFLICT (changed by someone since).
 */
async function afterNoMatch<T extends WithId>(
	db: Db,
	table: T,
	{
		id,
		set,
		what,
		repeat,
	}: { id: string | number; set: object; what: string; repeat?: RepeatCheck<RowOf<T>> | undefined },
) {
	const [current] = (await db
		.select()
		.from(table as PgTable)
		.where(eq(table.id, id))) as RowOf<T>[];
	if (!current) throw notFound(what);
	if (repeat && holds(current as Record<string, unknown>, set as Record<string, unknown>) && (await repeat(current))) {
		return current;
	}
	throw staleError(what);
}

// learn:start versioned
/**
 * Saves `set` only while the row still has `version` (its `updatedAt` when the
 * edit started), checked in the UPDATE's own WHERE: no separate lock, and of two
 * saves of the same version the second finds a newer one. Zero rows means it was
 * deleted (NOT_FOUND) or changed since (a stale CONFLICT, which forms turn into
 * "reload"). With `repeat`, an edit sent again after it landed (the row already holds
 * `set`, and `repeat` says the rest is as it wants) returns the row (decision 0304).
 */
export async function updateVersioned<T extends Versioned>(
	db: Db,
	table: T,
	{
		id,
		version,
		set,
		what,
		repeat,
	}: { id: string; version: string; set: PgUpdateSetSource<T>; what: string; repeat?: RepeatCheck<RowOf<T>> },
): Promise<RowOf<T>> {
	const [row] = (await db
		.update(table as PgTable)
		.set(set as PgUpdateSetSource<PgTable>)
		.where(and(eq(table.id, id), sameVersion(table.updatedAt, version)))
		.returning()) as RowOf<T>[];
	return row ?? afterNoMatch(db, table, { id, set, what, repeat });
}
// learn:end versioned

/** …or an integer `version` the save bumps (the products' rows, which change in ways that are not edits). */
type Counted = PgTable & { id: AnyPgColumn; version: AnyPgColumn };

/**
 * `updateVersioned` for a row with an integer `version`: saves `set` only while the row still
 * has `version`, and bumps it, in one UPDATE. Taskline, Kharcha and Marquee keep `version` apart
 * from `updated_at` because their single-field changes (a card moved, a status set) are
 * last-write-wins and must not make an open form stale (docs/guides/taskline.md,
 * "Concurrency"). Zero rows: gone (NOT_FOUND) or saved by someone else since (a stale CONFLICT),
 * or with `repeat`, a repeat of an edit that landed (the row is returned).
 */
export async function saveVersioned<T extends Counted>(
	db: Db,
	table: T,
	{
		id,
		version,
		set,
		what,
		repeat,
	}: { id: string | number; version: number; set: PgUpdateSetSource<T>; what: string; repeat?: RepeatCheck<RowOf<T>> },
): Promise<RowOf<T>> {
	const [row] = (await db
		.update(table as PgTable)
		.set({ ...set, version: sql`${table.version} + 1` } as PgUpdateSetSource<PgTable>)
		.where(and(eq(table.id, id), eq(table.version, version)))
		.returning()) as RowOf<T>[];
	return row ?? afterNoMatch(db, table, { id, set, what, repeat });
}

// learn:start unique
/** Postgres' unique_violation (23505) on `constraint` (or unique index), anywhere in the error's cause chain. */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
	for (let current: unknown = error; typeof current === "object" && current !== null; ) {
		const pg = current as { code?: unknown; constraint?: unknown; cause?: unknown };
		if (pg.code === "23505" && pg.constraint === constraint) return true;
		current = pg.cause;
	}
	return false;
}

/**
 * Uniqueness is the database's job: insert or update, then map a violation of
 * one of `constraints` to a CONFLICT on its form field. Checking first and then
 * writing races (two saves both see "free"). Anything else is returned as it was.
 *
 *   catch (error) { throw uniqueViolation(error, { project_slug_unique: { field: "slug", message: m.validation_slug_taken } }) }
 */
export function uniqueViolation(
	error: unknown,
	constraints: Readonly<Record<string, { field: string; message: () => string }>>,
): unknown {
	for (const [constraint, { field, message }] of Object.entries(constraints)) {
		if (isUniqueViolation(error, constraint)) {
			return new AppError("CONFLICT", `${constraint}: value taken`, { fieldErrors: { [field]: [message()] } });
		}
	}
	return error;
}
// learn:end unique

/** Whether no row but `exceptId` (the one being edited) has `value` in `column`: a form's check while typing. */
export async function isValueFree<T extends WithId>(
	db: Db,
	table: T,
	column: AnyPgColumn,
	value: string,
	exceptId?: string,
): Promise<boolean> {
	const [row] = await db
		.select({ id: table.id })
		.from(table as PgTable)
		.where(exceptId ? and(eq(column, value), ne(table.id, exceptId)) : eq(column, value))
		.limit(1);
	return !row;
}

/**
 * `base`, or the first of `base-2`, `base-3`… that no row has in `column` and
 * isn't `reserved` (role keys: "editor", "editor-2"). Between this read and the
 * insert another save can take it: the unique constraint still decides.
 */
export async function uniqueSlug<T extends PgTable>(
	db: Db,
	table: T,
	column: AnyPgColumn,
	base: string,
	reserved: ReadonlyArray<string> = [],
): Promise<string> {
	const rows = await db
		.select({ value: column })
		.from(table as PgTable)
		.where(or(eq(column, base), sql`${column} like ${`${base}-%`}`));
	const taken = new Set([...reserved, ...rows.map((row) => String(row.value))]);
	if (!taken.has(base)) return base;
	for (let suffix = 2; ; suffix++) {
		if (!taken.has(`${base}-${suffix}`)) return `${base}-${suffix}`;
	}
}

/**
 * Runs `change` in a transaction and writes the audit rows it reports in the
 * same one, so a change and its record commit together or not at all (0132; since
 * 0173 creates and edits of content are audited too). Report nothing for a change
 * that changed nothing.
 *
 *   return withAudit(db, actor, async (tx, audit) => {
 *     const role = await repo.createRole(tx, input);
 *     audit({ action: "role.create", target: { type: "role", id: role.id, label: role.name }, after: { name: role.name } });
 *     return role;
 *   });
 */
// learn:start audit
export function withAudit<T>(
	db: Db,
	actor: AuditActor,
	change: (tx: Tx, audit: (...entries: AuditEntry[]) => void) => Promise<T>,
): Promise<T> {
	return inTransaction(db, async (tx) => {
		const entries: AuditEntry[] = [];
		const result = await change(tx, (...more) => {
			entries.push(...more);
		});
		await recordAudit(tx, actor, entries);
		return result;
	});
}
// learn:end audit
