import "@tanstack/react-start/server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { internalError } from "@/lib/errors";
import { insertById, rowById } from "@/server/db/crud";
import { pdAccount, pdProfile } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";

export type MarqueeProfileRow = typeof pdProfile.$inferSelect;

/** The owner's default profile, made if it isn't there yet (two first calls at once make one). */
export async function ensureDefaultProfile(db: Db | Tx, ownerId: string, name: string): Promise<MarqueeProfileRow> {
	const [created] = await db
		.insert(pdProfile)
		.values({ ownerId, name, isDefault: true })
		.onConflictDoNothing({ target: pdProfile.ownerId, where: eq(pdProfile.isDefault, true) })
		.returning();
	if (created) return created;
	const [existing] = await db
		.select()
		.from(pdProfile)
		.where(and(eq(pdProfile.ownerId, ownerId), eq(pdProfile.isDefault, true)))
		.limit(1);
	if (!existing) throw internalError("pd_profile: the default profile vanished");
	return existing;
}

/** A profile of this owner, by id; null for anyone else's (or none). */
export async function ownedProfile(db: Db | Tx, ownerId: string, id: string): Promise<MarqueeProfileRow | null> {
	const [row] = await db
		.select()
		.from(pdProfile)
		.where(and(eq(pdProfile.id, id), eq(pdProfile.ownerId, ownerId)))
		.limit(1);
	return row ?? null;
}

export async function defaultProfile(db: Db | Tx, ownerId: string): Promise<MarqueeProfileRow | null> {
	const [row] = await db
		.select()
		.from(pdProfile)
		.where(and(eq(pdProfile.ownerId, ownerId), eq(pdProfile.isDefault, true)))
		.limit(1);
	return row ?? null;
}

/** The owner's profiles, the default first, then the oldest. */
export const profilesOf = (db: Db | Tx, ownerId: string) =>
	db
		.select()
		.from(pdProfile)
		.where(eq(pdProfile.ownerId, ownerId))
		.orderBy(desc(pdProfile.isDefault), asc(pdProfile.createdAt), asc(pdProfile.id));

/** The owner's profiles, locked for this transaction: their number and their locks change one at a time. */
export async function lockProfiles(tx: Tx, ownerId: string): Promise<MarqueeProfileRow[]> {
	await tx
		.select({ id: pdProfile.id })
		.from(pdProfile)
		.where(eq(pdProfile.ownerId, ownerId))
		.orderBy(asc(pdProfile.id))
		.for("update");
	// Read again once they're ours: a profile another change added while this one waited is in this read only.
	return profilesOf(tx, ownerId);
}

export type ProfileWrite = Partial<
	Pick<MarqueeProfileRow, "name" | "avatar" | "kids" | "cap" | "region" | "audioLanguage" | "autoplay" | "pinHash">
>;

/**
 * A new profile. With the browser's id (decision 0333) the same create sent twice at once
 * makes one row: the second finds the id taken, a CONFLICT with reason `retry`, and finds the
 * row when it is sent again (`profileById`).
 */
export async function insertProfile(
	db: Db | Tx,
	ownerId: string,
	values: ProfileWrite & { name: string; id?: string },
) {
	if (values.id !== undefined) return insertById(db, pdProfile, { ownerId, ...values }, "pd_profile");
	const [row] = await db
		.insert(pdProfile)
		.values({ ownerId, ...values })
		.returning();
	if (!row) throw internalError("pd_profile: insert returned nothing");
	return row;
}

/** Any owner's profile with this id: what a create sent again finds (its service checks the owner). */
export const profileById = (db: Db, id: string) => rowById(db, pdProfile, id);

export async function updateProfile(db: Db | Tx, ownerId: string, id: string, values: ProfileWrite) {
	const [row] = await db
		.update(pdProfile)
		.set(values)
		.where(and(eq(pdProfile.id, id), eq(pdProfile.ownerId, ownerId)))
		.returning();
	return row ?? null;
}

/** Deletes a profile that isn't the default (its rows go with it: cascade). */
export async function deleteProfile(db: Db | Tx, ownerId: string, id: string): Promise<boolean> {
	const rows = await db
		.delete(pdProfile)
		.where(and(eq(pdProfile.id, id), eq(pdProfile.ownerId, ownerId), eq(pdProfile.isDefault, false)))
		.returning({ id: pdProfile.id });
	return rows.length > 0;
}

export async function accountDigest(db: Db | Tx, userId: string): Promise<boolean> {
	const [row] = await db.select({ digest: pdAccount.digest }).from(pdAccount).where(eq(pdAccount.userId, userId));
	return row?.digest ?? false;
}

export async function setAccountDigest(db: Db | Tx, userId: string, digest: boolean, locale: string) {
	await db
		.insert(pdAccount)
		.values({ userId, digest, locale })
		.onConflictDoUpdate({ target: pdAccount.userId, set: { digest, locale, updatedAt: new Date() } });
}
