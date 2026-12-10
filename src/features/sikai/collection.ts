import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { sikaiKeys } from "./keys";
import type { SikaiProgress, SikaiReadMark } from "./schema";

/**
 * One learner's read cards as a TanStack DB collection over their cached progress (decision
 * 0451), for the write hook: marking a card read or unread shows at once on the card, the rod and
 * the course page, goes back if the server refuses, and is tried again after a lost answer.
 */
export const sikaiReadRows = collectionPer((userId: string) =>
	crudCollection<SikaiReadMark>(
		`sikai-read:${userId}`,
		sikaiKeys.progress(userId),
		(cached) => (cached as SikaiProgress | undefined)?.read ?? [],
	),
);
