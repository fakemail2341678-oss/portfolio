import { Link } from "@tanstack/react-router";
import { HandCoinsIcon, RepeatIcon, SkipForwardIcon, Trash2Icon } from "lucide-react";
import { useCrudCollection, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { WriteMark } from "@/components/crud/write-mark";
import { Button } from "@/components/ui/button";
import { CloudImage } from "@/features/attachments/components/cloud-image";
import { deleteRows } from "@/lib/crud/collection";
import { isoDateInstant } from "@/lib/i18n/date-only";
import { formatDate, formatDateTime, formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { BudgetMeter } from "../../budgets/components/budget-bar";
import { recurringName } from "../../budgets/labels";
import { kharchaKeys } from "../../keys";
import { FixBadge } from "../../kit/components/fix-badge";
import { ExpenseCard } from "../../kit/components/kharcha-card";
import { BalancePill, Money } from "../../kit/components/money-badge";
import { PersonAvatar } from "../../kit/components/person-avatar";
import { kharchaLinks } from "../../links";
import { kharchaMutations } from "../../queries";
import { useRecurringWrites } from "../../recurring/hooks/use-recurring-writes";
import { useKharchaActions, useKharchaUserId } from "../../shell/hooks/use-kharcha-actions";
import type { HomeTodo, RecurringView } from "../../types";
import { todoRows } from "../collection";
import { receiptTodoId, type TodoRow } from "../lib/home-rows";

/**
 * Home's to-dos (PLAN 14.5 "Home is a to-do list", Tasks 89, 91 and 94): receipts waiting
 * for their details, debts to settle, budgets near or over their limit, recurring expenses
 * made tomorrow, then possible duplicates. Each has its one next step: "Add
 * details" opens the expense dialog with the receipt; "Settle up" the settle-up dialog with
 * that friend; a duplicate opens its expense, where it can be dismissed.
 */
export function TodoList({ todos }: { todos: ReadonlyArray<TodoRow> }) {
	return (
		<ul className="divide-y divide-kh-rule" data-testid="kharcha-todos">
			{todos.map((todo) =>
				todo.kind === "receipt" ? (
					<DraftTodo key={todo.draft.id} todo={todo} />
				) : todo.kind === "settle" ? (
					<SettleTodo key={todo.person.id} todo={todo} />
				) : todo.kind === "budget" ? (
					<li key={todo.budget.id} className="flex flex-col gap-2 px-4 py-3 sm:px-5" data-testid="kharcha-todo-budget">
						<BudgetMeter budget={todo.budget} />
						<Link
							{...kharchaLinks.insights("budgets")}
							className="self-start text-caption text-kh-mark underline underline-offset-4"
						>
							{m.kharcha_todo_budget_open()}
						</Link>
					</li>
				) : todo.kind === "recurring" ? (
					<RecurringTodo key={todo.recurring.id} recurring={todo.recurring} />
				) : (
					<li
						key={todo.expense.id}
						className="flex flex-col gap-2 px-4 py-3 sm:px-5"
						data-testid="kharcha-todo-duplicate"
					>
						<ExpenseCard
							expense={todo.expense}
							category={todo.expense.category?.icon ?? null}
							{...(todo.expense.category ? { categoryColor: todo.expense.category.color } : {})}
							fixes={["duplicate"]}
							link={({ className, children }) => (
								<Link {...kharchaLinks.expense(todo.expense.id)} className={className}>
									{children}
								</Link>
							)}
						/>
						<p className="text-caption text-kh-muted">
							{m.kharcha_todo_duplicate_of({
								title: todo.of.title || m.kharcha_untitled(),
								date: formatDate(isoDateInstant(todo.of.spentOn), { dateStyle: "medium", timeZone: "UTC" }),
							})}
						</p>
					</li>
				),
			)}
		</ul>
	);
}

/** A recurring expense made tomorrow (Task 94): what, how much, and Skip or a look in Settings. */
function RecurringTodo({ recurring }: { recurring: RecurringView }) {
	const userId = useKharchaUserId();
	// Skipped, it leaves the to-dos at once (decision 0329).
	const { skip } = useRecurringWrites(userId);
	const name = recurringName(recurring);
	return (
		<li className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5" data-testid="kharcha-todo-recurring">
			<span className="grid size-8 shrink-0 place-items-center rounded-md border border-kh-hair bg-kh-ground text-kh-muted">
				<RepeatIcon className="size-4" aria-hidden />
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<Link {...kharchaLinks.settings("recurring")} className="truncate font-semibold hover:underline">
					{name}
				</Link>
				<p className="flex flex-wrap items-baseline gap-x-2 text-caption text-kh-muted">
					<Money amountMinor={recurring.amountMinor} currency={recurring.currency} size="sm" />
					<span>{m.kharcha_todo_recurring_tomorrow()}</span>
				</p>
			</div>
			<Button
				size="sm"
				variant="outline"
				onClick={() => skip.mutate({ recurringId: recurring.id, nextOn: recurring.nextOn })}
				data-testid="kharcha-todo-recurring-skip"
			>
				<SkipForwardIcon aria-hidden />
				{m.kharcha_recurring_skip()}
				<span className="sr-only">{` ${name}`}</span>
			</Button>
		</li>
	);
}

function SettleTodo({ todo }: { todo: Extract<HomeTodo, { kind: "settle" }> }) {
	const { settleUp } = useKharchaActions();
	return (
		<li className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5" data-testid="kharcha-todo-settle">
			<PersonAvatar name={todo.person.name} color={todo.person.color} />
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<Link {...kharchaLinks.friend(todo.person.id)} className="truncate font-semibold hover:underline">
					{todo.person.name}
				</Link>
				<BalancePill
					balances={todo.owe.map((amount) => ({ ...amount, amountMinor: -amount.amountMinor }))}
					layout="inline"
				/>
			</div>
			<Button
				size="sm"
				variant="outline"
				onClick={() => settleUp({ personId: todo.person.id })}
				data-testid="kharcha-todo-settle-up"
			>
				<HandCoinsIcon aria-hidden />
				{m.kharcha_create_settle()}
			</Button>
		</li>
	);
}

function DraftTodo({ todo }: { todo: Extract<TodoRow, { kind: "receipt" }> }) {
	const { draft } = todo;
	const userId = useKharchaUserId();
	const { addExpense } = useKharchaActions();
	const todos = useCrudCollection(todoRows(userId));
	// One just added says "Saving" until the server has it (decision 0329).
	const markOf = useRowMarks(todos);
	// Thrown away at once, with Undo in place of a confirm: nothing is sent until its window ends.
	const discard = useCrudMutation(kharchaMutations.deleteDraft(), {
		invalidate: [kharchaKeys.user(userId)],
		optimistic: (id) => deleteRows(todos, [receiptTodoId(id)]),
		undo: () => m.kharcha_todo_receipt_discarded(),
	});
	const [first] = draft.receipts;
	return (
		<li className="flex items-center gap-3 px-4 py-3 sm:px-5" data-testid="kharcha-todo-receipt">
			<span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-md border border-kh-hair bg-kh-ground">
				{first ? (
					<CloudImage image={first} variant="thumb" alt="" className="size-full object-cover" loading="lazy" />
				) : null}
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<p className="flex flex-wrap items-center gap-2">
					<span className="font-semibold">
						{draft.receipts.length > 1
							? m.kharcha_todo_receipts({ count: formatNumber(draft.receipts.length) })
							: m.kharcha_todo_receipt()}
					</span>
					<FixBadge kind="receipt" />
					<WriteMark mark={markOf(todo)} />
				</p>
				<p className="text-caption text-kh-muted">
					{m.kharcha_todo_receipt_added({ when: formatDateTime(draft.createdAt) })}
				</p>
			</div>
			<div className="flex shrink-0 items-center gap-1">
				<Button
					size="sm"
					variant="outline"
					onClick={() => addExpense({ draft })}
					data-testid="kharcha-todo-receipt-fill"
				>
					{m.kharcha_todo_receipt_fill()}
				</Button>
				<Button size="icon" variant="ghost" onClick={() => discard.mutate(draft.id)}>
					<Trash2Icon aria-hidden />
					<span className="sr-only">{m.kharcha_todo_receipt_discard()}</span>
				</Button>
			</div>
		</li>
	);
}
