import "@tanstack/react-start/server-only";
import { and, eq } from "drizzle-orm";
import { chPuzzleAttempt } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

/**
 * Attempts waiting to be posted to Lichess stop waiting: the account they were solved on is
 * gone (disconnected, replaced by another, or a guest's left behind), and they would be rated
 * on whichever one the player has next. They stay in the player's own progress.
 */
export async function forgetPendingAttempts(db: Db | Tx, ownerId: string): Promise<void> {
	await db
		.update(chPuzzleAttempt)
		.set({ lichess: null })
		.where(and(eq(chPuzzleAttempt.ownerId, ownerId), eq(chPuzzleAttempt.lichess, "pending")));
}
