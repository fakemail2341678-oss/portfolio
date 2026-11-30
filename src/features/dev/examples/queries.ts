import { mutationOptions, queryOptions } from "@tanstack/react-query";
import {
	createExampleTask,
	deleteExampleTasks,
	getExampleFailure,
	getExampleSnapshot,
	getExampleTask,
	listExampleEvents,
	listExampleMessages,
	listExampleTasks,
	resetExampleMessages,
	resetExampleTasks,
	setExampleTasksDone,
	startExampleJob,
	submitExampleContact,
} from "@/functions/examples";
import { feedQueryOptions } from "@/lib/list/feed";
import { exampleKeys } from "./keys";
import {
	EXAMPLE_SEARCH_DEFAULTS,
	type ExampleEventSearch,
	type ExampleTaskSearch,
	exampleTaskListInput,
} from "./search";

/**
 * Loader + Query example. The loader awaits ensureQuery on the server; the
 * result is dehydrated into the page, so the component's useSuspenseQuery reads
 * it from the cache: no request while hydrating, none until it's stale.
 */
export const exampleSnapshotQueryOptions = () =>
	queryOptions({
		queryKey: exampleKeys.snapshot(),
		queryFn: () => getExampleSnapshot(),
		staleTime: 60_000,
	});

export const exampleTasksQueryOptions = (search: ExampleTaskSearch) =>
	queryOptions({
		queryKey: exampleKeys.taskList(search),
		queryFn: () => listExampleTasks({ data: exampleTaskListInput(search) }),
	});

/** The feed example's pages, from the search's cursor on (the cursor contract). */
export const exampleEventFeedQueryOptions = (search: ExampleEventSearch) =>
	feedQueryOptions({
		queryKey: exampleKeys.eventFeed(search),
		search,
		read: (data) => listExampleEvents({ data }),
	});

/** The components example's data: the first page of example tasks. */
export const kitComponentsQueryOptions = () => exampleTasksQueryOptions(EXAMPLE_SEARCH_DEFAULTS);

export const exampleTaskQueryOptions = (id: string) =>
	queryOptions({
		queryKey: exampleKeys.task(id),
		queryFn: () => getExampleTask({ data: { id } }),
	});

/** The examples' writes (useCrudMutation adds the engine: optimistic where the example shows a change at once). */
export const exampleMutations = {
	setDone: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.tasks(), "done"],
			mutationFn: (input: { ids: string[]; done: boolean; fail: boolean }) => setExampleTasksDone({ data: input }),
		}),
	create: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.tasks(), "create"],
			mutationFn: (input: { id: string; title: string }) => createExampleTask({ data: input }),
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.tasks(), "delete"],
			mutationFn: (ids: string[]) => deleteExampleTasks({ data: { ids } }),
		}),
	/** Puts the example's tasks back as seeded: irreversible, so it waits for the server (PLAN 15.6). */
	reset: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.tasks(), "reset"],
			mutationFn: () => resetExampleTasks(),
		}),
	/** Puts the idempotency example's messages back. */
	resetMessages: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.all, "messages", "reset"],
			mutationFn: () => resetExampleMessages(),
		}),
	/** Starts the background-jobs example's job, failing its first `failures` tries. */
	startJob: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.all, "job"],
			mutationFn: (failures: number) => startExampleJob({ data: { failures } }),
		}),
	/** The contact example's form: sends an email, so it waits for the server. */
	sendContact: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.all, "contact"],
			mutationFn: (data: Parameters<typeof submitExampleContact>[0]["data"]) => submitExampleContact({ data }),
		}),
	/** Asks the server for something it refuses (the errors example's "forbidden" action). */
	failForbidden: () =>
		mutationOptions({
			mutationKey: [...exampleKeys.all, "failure"],
			mutationFn: () => getExampleFailure({ data: { case: "forbidden" } }),
		}),
};

/** Idempotency example: the messages sent so far (refetched after each send). */
export const exampleMessagesQueryOptions = () =>
	queryOptions({
		queryKey: [...exampleKeys.all, "messages"] as const,
		queryFn: () => listExampleMessages(),
	});
