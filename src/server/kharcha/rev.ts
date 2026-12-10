import "@tanstack/react-start/server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { khProfile } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

/**
 * A person's `rev` and the rows' `version`s (docs/guides/kharcha.md "Freshness").
 *
 * - `rev` (`kh_profile.rev`) goes up for everyone a change touches, in the change's
 *   transaction: open pages poll it and refetch when it moved. People without an account
 *   have no profile and nothing to refresh.
 * - `version` goes up when a form saves (an expense, a payment, a group): a save from an
 *   older version is refused as stale, so two people editing one expense don't overwrite
 *   each other unseen.
 */

// learn:start bump
/** Bumps the `rev` of each of these people who has an account. Bookkeeping: `updated_at` stays. */
export async function bumpRevs(tx: Tx, personIds: Iterable<string>): Promise<void> {
	const ids = [...new Set(personIds)];
	if (ids.length === 0) return;
	// Row locks in one order, so two changes touching the same people can't deadlock on their profiles.
	await tx
		.select({ userId: khProfile.userId })
		.from(khProfile)
		.where(inArray(khProfile.personId, ids))
		.orderBy(khProfile.userId)
		.for("update");
	await tx
		.update(khProfile)
		.set({ rev: sql`${khProfile.rev} + 1`, updatedAt: sql`${khProfile.updatedAt}` })
		.where(inArray(khProfile.personId, ids));
}
// learn:end bump

/** The caller's `rev`; 0 before their first use. */
export async function revOf(db: Db | Tx, userId: string): Promise<number> {
	const [row] = await db.select({ rev: khProfile.rev }).from(khProfile).where(eq(khProfile.userId, userId));
	return row?.rev ?? 0;
}
