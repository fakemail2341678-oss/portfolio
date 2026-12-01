import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArchiveRestoreIcon, PencilIcon, RepeatIcon, Trash2Icon } from "lucide-react";
import { lazy, type ReactNode, Suspense, useState } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { CloudImage } from "@/features/attachments/components/cloud-image";
import { formatMoney } from "@/lib/i18n/currency";
import { isoDateInstant } from "@/lib/i18n/date-only";
import { formatDate, formatDateTime, formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { SPLIT_METHOD_LABELS } from "../../groups/labels";
import { kharchaKeys } from "../../keys";
import { CategoryIcon } from "../../kit/components/category-icon";
import { FixBadge } from "../../kit/components/fix-badge";
import { expenseEffect } from "../../kit/components/kharcha-card";
import { Money } from "../../kit/components/money-badge";
import { PersonAvatar } from "../../kit/components/person-avatar";
import { refreshKharcha } from "../../lib/refresh";
import { kharchaLinks } from "../../links";
import { kharchaMeQueryOptions, kharchaMutations } from "../../queries";
import { useKharchaActions } from "../../shell/hooks/use-kharcha-actions";
import { CommentLine } from "../../threads/components/comment-row";
import { Composer } from "../../threads/components/composer";
import { usePlaces } from "../../threads/hooks/use-places";
import { useMarkRead } from "../../threads/hooks/use-read";
import { changeExpense, changeSpend, dropLines, dropSpend } from "../../threads/lib/places";
import { type ExpenseDetail, TRASH_DAYS } from "../../types";
import { expenseDetailRows } from "../collection";
import { historySentence } from "../lib/history";

const ReceiptViewer = lazy(() => import("./receipt-dialog"));
const RepeatDialog = lazy(() => import("../../recurring/components/repeat-dialog"));

const day = (value: string) => formatDate(isoDateInstant(value), { dateStyle: "medium", timeZone: "UTC" });

/**
 * An expense, read (PLAN Task 89, "the expense page"): what it was and the caller's part of
 * it, what it still needs (fix badges, a possible duplicate to dismiss), its receipts, its
 * history, its comments (Task 92), and its one primary action, Edit; deleting goes to the
 * trash, restorable for 30 days. The page and the panel over Spend both show it.
 *
 * Its writes show at once (decision 0328): to the trash with Undo (the expense leaves its
 * threads and Spend, and their balances move), back out of it, and "Not a duplicate".
 */
export function ExpensePanel({ expense: read, userId }: { expense: ExpenseDetail; userId: string }) {
	const queryClient = useQueryClient();
	const places = usePlaces(userId);
	const [expense = read] = useLiveRows(useCrudCollection(expenseDetailRows(userId)), [read]);
	const { editExpense } = useKharchaActions();
	const invalidate = [kharchaKeys.user(userId)];
	/** In the trash or out of it, as the server will answer: editable only out of it. */
	const trashed = (deleted: boolean) => {
		const editable = expense.can.delete || expense.can.restore;
		changeExpense(places, expense.id, (row) => {
			row.deletedAt = deleted ? new Date().toISOString() : null;
			row.can = { edit: editable && !deleted, delete: editable && !deleted, restore: editable && deleted };
		});
	};
	const scope = { groupId: expense.groupId, people: expense.people.map((person) => person.id) };
	// Out of its threads and Spend at once, with Undo; sent when the Undo window ends.
	const trash = useCrudMutation(kharchaMutations.trashExpense(), {
		invalidate,
		optimistic: ({ expenseId }) => {
			trashed(true);
			dropLines(places, scope, [expenseId]);
			dropSpend(places, [expenseId]);
		},
		undo: () => m.kharcha_expense_deleted(),
	});
	// Its threads and Spend show it again once the server has it back.
	const untrash = useCrudMutation(kharchaMutations.trashExpense(), { invalidate, optimistic: () => trashed(false) });
	const duplicate = useCrudMutation(kharchaMutations.markDuplicate(), {
		invalidate,
		optimistic: ({ expenseId }) => {
			changeExpense(places, expenseId, (row) => {
				row.duplicates = [];
				row.fixes = row.fixes.filter((kind) => kind !== "duplicate");
				row.mine.duplicateOk = true;
			});
			changeSpend(places, [expenseId], (item) => {
				if (item.source === "expense") item.fixes = item.fixes.filter((kind) => kind !== "duplicate");
			});
		},
	});
	const [viewing, setViewing] = useState<number | null>(null);
	const [repeating, setRepeating] = useState(false);
	const { data: me } = useSuspenseQuery(kharchaMeQueryOptions(userId));
	useMarkRead(userId, expense.talk);
	const title = expense.title || expense.merchant || m.kharcha_untitled();
	const shared = expense.people.length > 1;

	const remove = () => trash.mutate({ expenseId: expense.id, restore: false });
	const restore = () => untrash.mutate({ expenseId: expense.id, restore: true });
	const notDuplicate = () => duplicate.mutate({ expenseId: expense.id, ok: true });

	return (
		<article className="@container flex flex-col gap-5" data-testid="kharcha-expense">
			<header className="flex flex-col gap-2">
				<p className="flex items-center gap-2 text-kh-muted text-sm">
					<CategoryIcon
						icon={expense.category?.icon ?? null}
						{...(expense.category ? { color: expense.category.color } : {})}
						size="sm"
					/>
					<span className="min-w-0">
						<time dateTime={expense.spentOn}>{longDay(expense.spentOn)}</time>
						{" · "}
						{expense.category ? expense.category.name : m.kharcha_category_none()}
					</span>
				</p>
				<Money
					amountMinor={expense.amountMinor}
					currency={expense.currency}
					// As large as the column allows: the figures never wrap.
					size="fit"
				/>
				{shared || expense.kind === "refund" || expense.fixes.length > 0 ? (
					<p className="flex flex-wrap gap-1.5">
						{expense.kind === "refund" ? <Chip>{m.kharcha_kit_refund()}</Chip> : null}
						{shared ? <Chip>{SPLIT_METHOD_LABELS[expense.split.method]()}</Chip> : null}
						{expense.split.method === "itemized" && (expense.split.service > 0 || expense.split.tax > 0) ? (
							<Chip>{itemizedExtras(expense)}</Chip>
						) : null}
						{expense.fixes.map((kind) => (
							<FixBadge key={kind} kind={kind} />
						))}
					</p>
				) : null}
			</header>

			{expense.deletedAt ? (
				<div className="kh-hatch flex flex-wrap items-center gap-3 rounded-md border border-kh-owe px-3 py-2 text-sm">
					<p className="flex-1">{m.kharcha_expense_in_trash({ days: formatNumber(TRASH_DAYS) })}</p>
					{expense.can.restore ? (
						<Button size="sm" onClick={restore} disabled={untrash.isPending}>
							<ArchiveRestoreIcon aria-hidden />
							{m.kharcha_expense_restore()}
						</Button>
					) : null}
				</div>
			) : null}

			{expense.duplicates.length > 0 ? (
				<section aria-label={m.kharcha_expense_fixes()} className="flex flex-col gap-2">
					<div className="flex flex-col gap-2 rounded-md border border-kh-hair bg-kh-ground px-3 py-2 text-sm">
						<p>
							{m.kharcha_duplicate_of()}{" "}
							{expense.duplicates.map((ref, index) => (
								<span key={ref.id}>
									{index > 0 ? ", " : null}
									<Link
										{...kharchaLinks.expense(ref.id)}
										className="font-medium text-kh-mark underline underline-offset-4"
									>
										{ref.title || m.kharcha_untitled()}
									</Link>{" "}
									<span className="text-kh-muted">({day(ref.spentOn)})</span>
								</span>
							))}
						</p>
						<div>
							<Button size="sm" variant="outline" onClick={notDuplicate} disabled={duplicate.isPending}>
								{m.kharcha_duplicate_dismiss()}
							</Button>
						</div>
					</div>
				</section>
			) : null}

			{shared ? <SplitRows expense={expense} /> : null}

			<dl className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm empty:hidden">
				{expense.merchant && expense.merchant !== title ? (
					<Row label={m.kharcha_field_merchant()}>{expense.merchant}</Row>
				) : null}
				{expense.tags.length > 0 ? (
					<Row label={m.kharcha_field_tags()}>
						<span className="flex flex-wrap gap-1">
							{expense.tags.map((tag) => (
								<span key={tag.id} className="rounded-sm bg-kh-ground px-1.5 text-[0.8125rem]">
									{tag.name}
								</span>
							))}
						</span>
					</Row>
				) : null}
				{expense.method ? <Row label={m.kharcha_field_method()}>{expense.method.name}</Row> : null}
				{expense.notes ? (
					<Row label={m.kharcha_field_notes()}>
						<span className="whitespace-pre-line">{expense.notes}</span>
					</Row>
				) : null}
			</dl>

			<section aria-labelledby={`${expense.id}-receipts`} className="flex flex-col gap-2">
				<h2 id={`${expense.id}-receipts`} className="font-semibold text-sm">
					{m.kharcha_receipts_label()}
				</h2>
				{expense.receipts.length === 0 ? (
					<p className="text-caption text-kh-muted">{m.kharcha_receipts_none()}</p>
				) : (
					<ul className="flex flex-wrap gap-2">
						{expense.receipts.map((receipt, index) => (
							<li key={receipt.id}>
								<button
									type="button"
									onClick={() => setViewing(index)}
									className="kh-ease relative block size-24 overflow-hidden rounded-md border border-kh-hair bg-kh-ground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
								>
									<CloudImage
										image={receipt}
										variant="thumb"
										alt=""
										className="size-full object-cover"
										loading="lazy"
									/>
									{receipt.format === "pdf" ? (
										<span className="absolute start-1 bottom-1 rounded-sm bg-kh-page px-1 font-semibold text-[0.6875rem]">
											{m.kharcha_receipt_pdf()}
										</span>
									) : null}
									<span className="sr-only">{m.kharcha_receipt_open({ number: formatNumber(index + 1) })}</span>
								</button>
							</li>
						))}
					</ul>
				)}
			</section>

			<div className="flex flex-wrap gap-2">
				{expense.can.edit ? (
					<Button onClick={() => editExpense(expense)} data-testid="kharcha-expense-edit">
						<PencilIcon aria-hidden />
						{m.kharcha_expense_edit()}
					</Button>
				) : null}
				{expense.can.edit && !expense.recurring ? (
					<Button variant="outline" onClick={() => setRepeating(true)} data-testid="kharcha-expense-repeat">
						<RepeatIcon aria-hidden />
						{m.kharcha_recurring_repeat()}
					</Button>
				) : null}
				{expense.can.delete ? (
					<Button variant="ghost" onClick={remove} disabled={trash.isPending}>
						<Trash2Icon aria-hidden />
						{m.kharcha_expense_delete()}
					</Button>
				) : null}
			</div>
			{expense.recurring ? (
				<p className="flex items-center gap-1.5 text-kh-muted text-sm" data-testid="kharcha-expense-repeats">
					<RepeatIcon className="size-4" aria-hidden />
					{m.kharcha_recurring_repeats()}
					{expense.recurring.mine ? (
						<Link
							{...kharchaLinks.settings("recurring")}
							className="font-medium text-kh-mark underline underline-offset-4"
						>
							{m.kharcha_recurring_manage()}
						</Link>
					) : null}
				</p>
			) : null}
			{repeating ? (
				<Suspense fallback={null}>
					<RepeatDialog
						from={{ expenseId: expense.id, spentOn: expense.spentOn }}
						today={me?.today ?? expense.spentOn}
						onSaved={(recurring) => {
							queryClient.setQueryData(kharchaKeys.recurring(userId), recurring);
							void refreshKharcha(queryClient, userId);
						}}
						onClose={() => setRepeating(false)}
					/>
				</Suspense>
			) : null}

			<section aria-labelledby={`${expense.id}-history`} className="flex flex-col gap-2">
				<h2 id={`${expense.id}-history`} className="font-semibold text-sm">
					{m.kharcha_expense_history()}
				</h2>
				<ol className="flex flex-col gap-1.5 border-kh-hair border-s ps-3">
					{expense.activity.map((line) => (
						<li key={line.id} className="text-caption">
							<span className="text-kh-ink">{historySentence(line, expense.currency)}</span>{" "}
							<time dateTime={line.at} className="text-kh-muted">
								{formatDateTime(line.at)}
							</time>
						</li>
					))}
				</ol>
			</section>

			<section
				aria-labelledby={`${expense.id}-comments`}
				className="flex flex-col gap-2"
				data-testid="kharcha-expense-comments"
			>
				<h2 id={`${expense.id}-comments`} className="font-semibold text-sm">
					{m.kharcha_comments()}
				</h2>
				{expense.comments.length > 0 ? (
					<ol className="flex flex-col divide-y divide-kh-rule">
						{expense.comments.map((comment) => (
							<li key={comment.id} className="py-1.5">
								<CommentLine
									comment={comment}
									userId={userId}
									thread={expense.talk.thread}
									mentionable={expense.talk.mentionable}
								/>
							</li>
						))}
					</ol>
				) : (
					<p className="text-caption text-kh-muted">{m.kharcha_comments_none()}</p>
				)}
				{expense.talk.canComment ? (
					<Composer
						talk={expense.talk}
						userId={userId}
						label={m.kharcha_comment_on({ title: expense.title || expense.merchant })}
					/>
				) : null}
			</section>

			{viewing !== null ? (
				<Suspense fallback={null}>
					<ReceiptViewer receipts={expense.receipts} start={viewing} onClose={() => setViewing(null)} />
				</Suspense>
			) : null}
		</article>
	);
}

/** "Tuesday, 14 October 2025": the day it was spent, whole (the date is a calendar day, UTC). */
const longDay = (value: string) => formatDate(isoDateInstant(value), { dateStyle: "full", timeZone: "UTC" });

/** A quiet fact under the amount: how it was split, a refund, an itemized bill's extras. */
function Chip({ children }: { children: ReactNode }) {
	return (
		<span className="inline-flex items-center rounded-full border border-kh-hair px-2.5 py-0.5 text-caption text-kh-muted">
			{children}
		</span>
	);
}

/** An itemized bill's service charge and VAT, as the bill printed them: "Service NPR 616.00 · VAT NPR 880.00". */
function itemizedExtras(expense: ExpenseDetail): string {
	if (expense.split.method !== "itemized") return "";
	const { service, tax } = expense.split;
	return [
		service > 0 ? `${m.kharcha_split_service()} ${formatMoney(service, expense.currency)}` : "",
		tax > 0 ? `${m.kharcha_split_tax()} ${formatMoney(tax, expense.currency)}` : "",
	]
		.filter(Boolean)
		.join(" · ");
}

/**
 * Who paid and who owes what (decision 0330, 0291's comp): PAID BY, each payer with what they
 * put in; SPLIT, each person with their share, the caller's own row saying in words what it
 * means for them ("you owe Asha", "you lent"); and the total, ruled twice.
 */
function SplitRows({ expense }: { expense: ExpenseDetail }) {
	const person = (id: string) => expense.people.find((one) => one.id === id);
	const payers = expense.payers.filter((payer) => payer.amountMinor > 0);
	const shares = expense.shares.filter((share) => share.owedMinor !== 0);
	const effect = expenseEffect(expense);
	const head = "font-semibold text-[0.6875rem] text-kh-muted uppercase tracking-wider";
	const row = "grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-1.5";
	const nameOf = (id: string) => {
		const one = person(id);
		return one?.isMe ? m.kharcha_you_subject() : (one?.name ?? m.kharcha_untitled());
	};
	return (
		<div className="flex flex-col gap-4" data-testid="kharcha-expense-split">
			<section aria-labelledby={`${expense.id}-paid`} className="flex flex-col gap-1">
				<h2 id={`${expense.id}-paid`} className={head}>
					{m.kharcha_split_paid_by()}
				</h2>
				<ul className="divide-y divide-kh-rule">
					{payers.map((payer) => {
						const one = person(payer.personId);
						return (
							<li key={payer.personId} className={row}>
								<PersonAvatar name={one?.name ?? ""} color={one?.color ?? "gray"} size="md" />
								<span className="truncate text-sm">{nameOf(payer.personId)}</span>
								<Money amountMinor={payer.amountMinor} currency={expense.currency} />
							</li>
						);
					})}
				</ul>
			</section>
			<section aria-labelledby={`${expense.id}-split`} className="flex flex-col gap-1">
				<h2 id={`${expense.id}-split`} className={head}>
					{m.kharcha_split_title()}
				</h2>
				<ul className="divide-y divide-kh-rule">
					{shares.map((share) => {
						const one = person(share.personId);
						const mine = one?.isMe === true && effect.tone !== "muted";
						return (
							<li key={share.personId} className={row} data-testid={mine ? "kharcha-expense-my-share" : undefined}>
								<PersonAvatar name={one?.name ?? ""} color={one?.color ?? "gray"} size="md" />
								{mine ? (
									// The caller's row is their share like any other's, and under it what the expense means
									// for them with its own amount ("You lent NPR 2,000.00"), in its tone.
									<span className="flex min-w-0 flex-col">
										<span className="truncate text-sm">{nameOf(share.personId)}</span>
										<span
											className={cn(
												"truncate font-medium text-xs first-letter:uppercase",
												effect.tone === "owed" ? "text-kh-owed" : "text-kh-owe",
											)}
										>
											{effect.words} {formatMoney(effect.amount, expense.currency)}
										</span>
									</span>
								) : (
									<span className="min-w-0 truncate text-sm">{nameOf(share.personId)}</span>
								)}
								<Money amountMinor={share.owedMinor} currency={expense.currency} />
							</li>
						);
					})}
					<li className={cn(row, "grid-cols-[minmax(0,1fr)_auto] border-kh-hair border-t-2")}>
						<span className="font-semibold text-sm">{m.kharcha_expense_total()}</span>
						<Money amountMinor={expense.amountMinor} currency={expense.currency} className="kh-double" />
					</li>
				</ul>
			</section>
		</div>
	);
}

function Row({ label, children }: { label: string; children: ReactNode }) {
	return (
		<>
			<dt className="text-kh-muted">{label}</dt>
			<dd className="min-w-0 wrap-anywhere">{children}</dd>
		</>
	);
}
