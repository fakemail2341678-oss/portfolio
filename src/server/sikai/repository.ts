import "@tanstack/react-start/server-only";
import { and, desc, eq } from "drizzle-orm";
import { sikaiProgress } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

/** Sikai's progress rows (decision 0451): the cards each learner marked read. SQL only. */

/** A learner's read cards, newest first. */
export async function listRead(db: Db, ownerId: string) {
	return db
		.select({ lesson: sikaiProgress.lesson, readAt: sikaiProgress.readAt })
		.from(sikaiProgress)
		.where(eq(sikaiProgress.ownerId, ownerId))
		.orderBy(desc(sikaiProgress.readAt), sikaiProgress.lesson);
}

/** Marks a card read; already read, it keeps the first time. */
export async function insertRead(tx: Tx, ownerId: string, lesson: string, readAt: Date): Promise<void> {
	await tx
		.insert(sikaiProgress)
		.values({ ownerId, lesson, readAt })
		.onConflictDoNothing({ target: [sikaiProgress.ownerId, sikaiProgress.lesson] });
}

/** Marks a card unread; not read, nothing changes. */
export async function deleteRead(tx: Tx, ownerId: string, lesson: string): Promise<void> {
	await tx.delete(sikaiProgress).where(and(eq(sikaiProgress.ownerId, ownerId), eq(sikaiProgress.lesson, lesson)));
}

/**
 * Moves a guest's read cards to an account (decision 0186): a card both read keeps the
 * account's time; the guest's rows go.
 */
export async function transferRead(tx: Tx, fromUserId: string, toUserId: string): Promise<void> {
	const rows = await tx
		.select({ lesson: sikaiProgress.lesson, readAt: sikaiProgress.readAt })
		.from(sikaiProgress)
		.where(eq(sikaiProgress.ownerId, fromUserId));
	if (rows.length === 0) return;
	await tx
		.insert(sikaiProgress)
		.values(rows.map((row) => ({ ...row, ownerId: toUserId })))
		.onConflictDoNothing({ target: [sikaiProgress.ownerId, sikaiProgress.lesson] });
	await tx.delete(sikaiProgress).where(eq(sikaiProgress.ownerId, fromUserId));
}
