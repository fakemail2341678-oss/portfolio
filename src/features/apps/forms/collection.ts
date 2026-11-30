import { collectionPer, crudCollection } from "@/lib/crud/collection";
import { formsKeys } from "./keys";
import type { FormDetail, FormSummary } from "./types";

/**
 * One user's forms as TanStack DB collections over the reads the loaders filled (decisions
 * 0195, 0321), for the write hook (useCrudMutation): a delete on the list and opening or
 * closing a form in the builder show at once, marked "saving", go back if the server
 * refuses, and are tried again after a lost answer. A new form and the builder's save wait
 * (the builder opens on the server's copy, and a save needs the version it returns).
 */

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** The forms of the list page. */
export const formRows = collectionPer((userId) =>
	crudCollection<FormSummary>(`forms:${userId}`, formsKeys.list(userId), (cached) =>
		isObject(cached) && Array.isArray(cached.forms) ? (cached.forms as FormSummary[]) : [],
	),
);

/** The forms open in the builder, each its own read. */
export const formDetailRows = collectionPer((userId) =>
	crudCollection<FormDetail>(`forms:detail:${userId}`, [...formsKeys.user(userId), "form"], (cached) =>
		isObject(cached) && typeof cached.id === "string" && Array.isArray(cached.fields) ? [cached as FormDetail] : [],
	),
);
