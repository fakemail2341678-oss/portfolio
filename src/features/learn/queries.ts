import { queryOptions } from "@tanstack/react-query";
import { getLearnPath, getLearnReference, searchLearn } from "@/functions/learn";
import { learnKeys } from "./keys";

/** The data is built from the source once per server start: it never changes while a page is open. */
const STATIC = { staleTime: Number.POSITIVE_INFINITY } as const;

/** The path's sections (/dev/learn). */
export const learnPathQueryOptions = () =>
	queryOptions({ queryKey: learnKeys.path(), queryFn: () => getLearnPath(), ...STATIC });

/** The reference's folders and one folder's exports ("" for the first folder). */
export const learnReferenceQueryOptions = (area: string) =>
	queryOptions({
		queryKey: learnKeys.reference(area),
		queryFn: () => getLearnReference({ data: { area } }),
		...STATIC,
	});

/** The path sections and exports that match `q`. */
export const learnSearchQueryOptions = (q: string) =>
	queryOptions({ queryKey: learnKeys.search(q), queryFn: () => searchLearn({ data: { q } }), ...STATIC });
