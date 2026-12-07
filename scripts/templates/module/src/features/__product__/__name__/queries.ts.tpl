import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	create__Pascal__,
	delete__Pascal__,
	list__Pascal__,
	update__Pascal__,
} from "@/functions/__product__/__name__";
import { __camel__Keys } from "./keys";
import type { __Pascal__Input, __Pascal__Update } from "./schema";
import { __UPPER___PAGE_SIZE, type __Pascal__Search } from "./search";

/** The caller's rows, a page at a time: the loader ensures it, the page reads it with useSuspenseQuery. */
export const __camel__ListQueryOptions = (search: __Pascal__Search) =>
	queryOptions({
		queryKey: __camel__Keys.list(search),
		queryFn: () => list__Pascal__({ data: { ...search, pageSize: __UPPER___PAGE_SIZE } }),
	});

/** Writes, keyed (useMutationState can find them). useCrudMutation and useCrudForm add the rest. */
export const __camel__Mutations = {
	create: () =>
		mutationOptions({
			mutationKey: [...__camel__Keys.all, "create"],
			mutationFn: (input: __Pascal__Input) => create__Pascal__({ data: input }),
		}),
	update: () =>
		mutationOptions({
			mutationKey: [...__camel__Keys.all, "update"],
			mutationFn: (input: __Pascal__Update) => update__Pascal__({ data: input }),
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...__camel__Keys.all, "delete"],
			mutationFn: (ids: string[]) => delete__Pascal__({ data: { ids } }),
		}),
};
