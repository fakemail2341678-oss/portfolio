import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { notesKeys } from "./keys";
import type { NoteSummary } from "./types";

/**
 * One user's notes as a TanStack DB collection over the list query the loader filled
 * (decisions 0190, 0321), for the write hook (useCrudMutation): pins, archiving and deletes
 * show at once, marked "saving", go back if the server refuses, and are tried again after
 * a lost answer. A new note waits (the editor opens on the server's copy), and so do the
 * editor's saves, against the version it opened at.
 */
export const noteRows = collectionPer((userId) =>
	crudCollection<NoteSummary>(`notes:${userId}`, notesKeys.list(userId), (cached) =>
		typeof cached === "object" && cached !== null && "notes" in cached && Array.isArray(cached.notes)
			? (cached.notes as NoteSummary[])
			: [],
	),
);
