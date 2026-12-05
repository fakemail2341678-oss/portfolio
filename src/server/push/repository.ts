import "@tanstack/react-start/server-only";
import { and, eq, gt, inArray } from "drizzle-orm";
import { pushSubscription, session } from "@/server/db/schema";
import type { Db } from "@/server/db/types";

/** Web push subscriptions' SQL (decision 0380). */

/** A subscription as it is stored. */
export type PushRow = typeof pushSubscription.$inferInsert;

/**
 * Stores a device's subscription for `row.sessionId`. The endpoint is unique: a browser that
 * turns push on again, or for someone else, takes its row over (keys, person and sign-in).
 */
export async function upsertSubscription(db: Db, row: PushRow): Promise<void> {
	await db
		.insert(pushSubscription)
		.values(row)
		.onConflictDoUpdate({
			target: pushSubscription.endpoint,
			set: { userId: row.userId, sessionId: row.sessionId, app: row.app, p256dh: row.p256dh, auth: row.auth },
		});
}

/** Removes the caller's own subscription for this device; another person's row is left alone. */
export async function deleteSubscription(db: Db, userId: string, app: string, endpoint: string): Promise<void> {
	await db
		.delete(pushSubscription)
		.where(
			and(eq(pushSubscription.userId, userId), eq(pushSubscription.app, app), eq(pushSubscription.endpoint, endpoint)),
		);
}

/** Removes subscriptions the push service says are gone (404, 410). */
export async function deleteEndpoints(db: Db, endpoints: ReadonlyArray<string>): Promise<void> {
	if (endpoints.length === 0) return;
	await db.delete(pushSubscription).where(inArray(pushSubscription.endpoint, [...endpoints]));
}

/** The endpoints this sign-in turned on for `app`. */
export async function sessionEndpoints(db: Db, sessionId: string, app: string): Promise<string[]> {
	const rows = await db
		.select({ endpoint: pushSubscription.endpoint })
		.from(pushSubscription)
		.where(and(eq(pushSubscription.sessionId, sessionId), eq(pushSubscription.app, app)));
	return rows.map((row) => row.endpoint);
}

/** `userId`'s subscriptions to `app` whose sign-in hasn't expired: where a push goes. */
export function liveSubscriptions(db: Db, app: string, userId: string, now: Date) {
	return db
		.select({ endpoint: pushSubscription.endpoint, p256dh: pushSubscription.p256dh, auth: pushSubscription.auth })
		.from(pushSubscription)
		.innerJoin(session, eq(session.id, pushSubscription.sessionId))
		.where(and(eq(pushSubscription.userId, userId), eq(pushSubscription.app, app), gt(session.expiresAt, now)));
}
