import "@tanstack/react-start/server-only";
import { eq, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { user } from "@/server/db/schema";
import type { Db } from "@/server/db/types";

/**
 * Ownership in the showcase apps (decision 0187): every app table has `owner_id`, and
 * every read and write is scoped by it, so a user (or guest) only ever sees and
 * changes their own rows. A row of someone else's is "not found", never "forbidden":
 * the answer doesn't tell whether it exists.
 */
/** A table of an app's rows: each has its owner. */
export type Owned = PgTable & { ownerId: PgColumn };

/** The condition every query of an app's repository includes (and its claim moves rows by). */
export const ownedBy = (table: Owned, userId: string) => eq(table.ownerId, userId);

/**
 * Whose rows may be public: an account's, never a guest's (0186) nor a banned account's
 * (decision 0355): banning someone takes down what they published. For a query that joins
 * the owner's `user` row.
 */
export const mayPublish = sql`not coalesce(${user.isAnonymous}, false) and not coalesce(${user.banned}, false)`;

/**
 * What an app's service works with: the database and who is asking (from
 * `requireAppsUser`). Guests and accounts alike; `isGuest` only decides what can be
 * published (0186). Tests pass their own.
 */
export type AppServices = { db: Db; user: { id: string; isGuest: boolean } };
