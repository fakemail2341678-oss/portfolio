import { type MutationFunctionContext, type UseMutationOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { deletedMessage, useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { WriteMark } from "@/components/crud/write-mark";
import { DbScope } from "@/components/layout/db-scope";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { exampleTasksRows } from "@/features/dev/examples/collection";
import { Demo, ExamplePage } from "@/features/dev/examples/components/example-page";
import { OPTIMISTIC_SEARCH } from "@/features/dev/examples/constants";
import { exampleKeys } from "@/features/dev/examples/keys";
import { exampleMutations, exampleTasksQueryOptions } from "@/features/dev/examples/queries";
import type { ExampleTask } from "@/features/dev/examples/schema";
import { staticCrumb } from "@/lib/breadcrumbs";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import { AppError } from "@/lib/errors";
import { formatNumber } from "@/lib/i18n/intl";
import { ensureQuery } from "@/lib/query";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

/**
 * The write engine (useCrudMutation, src/lib/crud/write.ts, decision 0304) on the example
 * tasks, inside <DbScope> (TanStack DB isn't on every page, decision 0189):
 * - ticking, adding and deleting change the list's collection at once, marked "saving";
 * - "refuses": the rows go back and a toast says why (ticking asks the real server to refuse);
 * - "loses two tries": the browser drops the first two sends; the change stays and the
 *   third try lands (what an unknown failure does);
 * - "is down": every try fails; the row is marked "Not saved" with Retry and Discard;
 * - a new task has the client's id and shows at the top until the refetch places it;
 * - deleting has Undo instead of a confirm; ticking one task fast queues its writes.
 * The failures other than the server's refusal are made in the browser, for the example.
 */
export const Route = createFileRoute("/dev/examples/optimistic")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const [{ exampleTasksQueryOptions }, { OPTIMISTIC_SEARCH }] = await Promise.all([
			import("@/features/dev/examples/queries"),
			import("@/features/dev/examples/constants"),
		]);
		await ensureQuery(context.queryClient, exampleTasksQueryOptions(OPTIMISTIC_SEARCH));
	},
	staticData: { breadcrumb: staticCrumb(m.examples_optimistic_title) },
	head: () => privateHead(m.examples_optimistic_title()),
	component: () => (
		<DbScope>
			<OptimisticExample />
		</DbScope>
	),
});

const OUTCOMES = ["ok", "refuse", "flaky", "down"] as const;
type Outcome = (typeof OUTCOMES)[number];

/** Shorter than the app's (RETRY): three tries a few hundred milliseconds apart. */
const EXAMPLE_RETRY = { attempts: 3, baseWait: 300, maxWait: 1200 };

function OptimisticExample() {
	const { data: page } = useSuspenseQuery(exampleTasksQueryOptions(OPTIMISTIC_SEARCH));
	const rows = useCrudCollection(exampleTasksRows);
	const tasks = useLiveRows(rows, page.items);
	const markOf = useRowMarks(rows);
	const [outcome, setOutcome] = useState<Outcome>("ok");
	// Read when each try is sent, so switching the outcome changes the next retry.
	const current = useRef<Outcome>("ok");
	const tries = useRef(new WeakMap<object, number>());
	const outcomeId = useId();

	/** The example's network: "flaky" loses the first two tries of each write, "down" all of them. */
	const simulated = <TData, TVariables extends object>(
		options: UseMutationOptions<TData, Error, TVariables>,
		refuse: boolean,
	): UseMutationOptions<TData, Error, TVariables> => ({
		...options,
		mutationFn: (variables: TVariables, context: MutationFunctionContext) => {
			const attempt = (tries.current.get(variables) ?? 0) + 1;
			tries.current.set(variables, attempt);
			const now = current.current;
			if (now === "down" || (now === "flaky" && attempt <= 2)) return Promise.reject(new TypeError("Failed to fetch"));
			if (now === "refuse" && refuse) return Promise.reject(new AppError("CONFLICT", "Refused (examples)"));
			if (!options.mutationFn) return Promise.reject(new TypeError("No mutationFn"));
			return options.mutationFn(variables, context);
		},
	});

	const invalidate = [exampleKeys.tasks()];
	// Ticking asks the real server to refuse (`fail`); adding and deleting are refused here.
	const setDone = useCrudMutation(simulated(exampleMutations.setDone(), false), {
		invalidate,
		optimistic: ({ ids, done }) =>
			updateRows(rows, ids, (task) => {
				task.done = done;
			}),
		retry: EXAMPLE_RETRY,
	});
	const create = useCrudMutation(simulated(exampleMutations.create(), true), {
		invalidate,
		optimistic: ({ id, title }) =>
			insertRows<ExampleTask>(rows, [
				{ id, title, priority: "medium", done: false, createdAt: new Date().toISOString() },
			]),
		retry: EXAMPLE_RETRY,
	});
	const remove = useCrudMutation(simulated(exampleMutations.delete(), true), {
		invalidate,
		optimistic: (ids) => deleteRows(rows, ids),
		undo: (ids) => deletedMessage(rows, ids, (task) => task.title),
		retry: EXAMPLE_RETRY,
	});

	const choose = (value: string) => {
		const next = OUTCOMES.find((option) => option === value) ?? "ok";
		current.current = next;
		setOutcome(next);
	};
	const labels: Record<Outcome, string> = {
		ok: m.examples_optimistic_outcome_ok(),
		refuse: m.examples_optimistic_outcome_refuse(),
		flaky: m.examples_optimistic_outcome_flaky(),
		down: m.examples_optimistic_outcome_down(),
	};

	return (
		<ExamplePage slug="optimistic">
			<Demo title={m.examples_optimistic_demo()} note={m.examples_optimistic_note()}>
				<div className="flex flex-col gap-2">
					<Label id={outcomeId}>{m.examples_optimistic_outcome()}</Label>
					<RadioGroup
						aria-labelledby={outcomeId}
						value={outcome}
						onValueChange={choose}
						className="flex flex-wrap gap-x-5 gap-y-2"
						data-testid="outcome"
					>
						{OUTCOMES.map((option) => (
							<div key={option} className="flex items-center gap-2">
								<RadioGroupItem value={option} id={`${outcomeId}-${option}`} />
								<Label htmlFor={`${outcomeId}-${option}`} className="font-normal">
									{labels[option]}
								</Label>
							</div>
						))}
					</RadioGroup>
				</div>
				<div>
					<Button
						type="button"
						variant="outline"
						onClick={() =>
							create.mutate({
								id: newId(),
								title: m.examples_optimistic_new_task({ count: formatNumber(tasks.length + 1) }),
							})
						}
						data-testid="add-task"
					>
						<PlusIcon aria-hidden />
						{m.examples_optimistic_add()}
					</Button>
				</div>
				<ul className="divide-y rounded-md border" data-testid="optimistic-list">
					{tasks.map((task) => (
						<TaskRow
							key={task.id}
							task={task}
							mark={markOf(task)}
							onToggle={(done) => setDone.mutate({ ids: [task.id], done, fail: current.current === "refuse" })}
							onDelete={() => void remove.mutateAsync([task.id]).catch(() => undefined)}
						/>
					))}
				</ul>
			</Demo>
		</ExamplePage>
	);
}

function TaskRow({
	task,
	mark,
	onToggle,
	onDelete,
}: {
	task: ExampleTask;
	mark: ReturnType<ReturnType<typeof useRowMarks<ExampleTask>>>;
	onToggle: (done: boolean) => void;
	onDelete: () => void;
}) {
	const id = useId();
	return (
		<li className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm" data-write={mark?.state} data-testid="task-row">
			<Checkbox id={id} checked={task.done} onCheckedChange={(checked) => onToggle(checked === true)} />
			<Label htmlFor={id} className={task.done ? "font-normal text-muted-foreground line-through" : "font-normal"}>
				{task.title}
			</Label>
			{mark ? <WriteMark mark={mark} /> : null}
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				className="ms-auto"
				aria-label={m.examples_optimistic_delete({ title: task.title })}
				onClick={onDelete}
			>
				<Trash2Icon aria-hidden />
			</Button>
		</li>
	);
}
