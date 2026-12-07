import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { linksKeys } from "./keys";
import type { LinkItem } from "./types";

/**
 * One user's links as a TanStack DB collection over the list query the loader filled
 * (decision 0321), for the write hook (useCrudMutation): an edit, pausing and a delete
 * show at once, marked "saving", go back if the server refuses, and are tried again after
 * a lost answer. A new link waits for the server, which makes its slug.
 */
export const linkRows = collectionPer((userId) =>
	crudCollection<LinkItem>(`links:${userId}`, linksKeys.list(userId), (cached) =>
		typeof cached === "object" && cached !== null && "links" in cached && Array.isArray(cached.links)
			? (cached.links as LinkItem[])
			: [],
	),
);
