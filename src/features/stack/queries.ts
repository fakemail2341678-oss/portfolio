import { queryOptions } from "@tanstack/react-query";
import { listStack } from "@/functions/stack";
import { stackKeys } from "./keys";
import { STACK_PAGE_SIZE } from "./schema";
import type { StackSearch } from "./search";

export const stackListQueryOptions = (search: StackSearch) =>
	queryOptions({
		queryKey: stackKeys.list(search),
		queryFn: () => listStack({ data: { ...search, pageSize: STACK_PAGE_SIZE } }),
	});
