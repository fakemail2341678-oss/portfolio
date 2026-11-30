import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { createLink, deleteLink, getLinkStats, listLinks, updateLink } from "@/functions/apps/links";
import { deletedAlready } from "@/lib/crud/write-endings";
import { linksKeys } from "./keys";
import type { CreateLinkInput, UpdateLinkInput } from "./schema";

export const linksListQueryOptions = (userId: string) =>
	queryOptions({ queryKey: linksKeys.list(userId), queryFn: () => listLinks() });

export const linkStatsQueryOptions = (userId: string, id: string) =>
	queryOptions({ queryKey: linksKeys.stats(userId, id), queryFn: () => getLinkStats({ data: { id } }) });

/**
 * Links' writes, run by useCrudMutation over `linkRows` (./collection.ts, decision 0321).
 * An edit sets fields and a delete whose link is gone has done its job, so both are safe
 * to send again; a create waits for the server (it makes the slug).
 */
export const linkMutations = {
	create: () =>
		mutationOptions({
			mutationKey: [...linksKeys.all, "create"],
			mutationFn: (input: CreateLinkInput) => createLink({ data: input }),
		}),
	update: () =>
		mutationOptions({
			mutationKey: [...linksKeys.all, "update"],
			mutationFn: (input: UpdateLinkInput) => updateLink({ data: input }),
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...linksKeys.all, "delete"],
			mutationFn: (id: string) => deleteLink({ data: { id } }).catch(deletedAlready),
		}),
};
