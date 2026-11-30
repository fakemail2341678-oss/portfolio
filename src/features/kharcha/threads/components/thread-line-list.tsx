import type { ReactNode } from "react";
import { WriteMark } from "@/components/crud/write-mark";
import type { RowMark } from "@/lib/crud/write-marks";
import { m } from "@/paraglide/messages";
import { recentSentence } from "../../home/lib/recent-line";
import { type CardLink, ExpenseCard, PaymentCard } from "../../kit/components/kharcha-card";
import { LedgerLine, LedgerPage, LedgerTail, SystemLine } from "../../kit/components/ledger-panel";
import type { ThreadItem, ThreadTalk } from "../../types";
import { CommentLine } from "./comment-row";

/**
 * A thread's page of the book (Task 90, PLAN 14.5 "Conversations"): its lines oldest
 * first, each day once in the margin: expense cards that open the expense, payment cards,
 * the app's own system lines and comments (Task 92). `expenseLink` makes an expense's link (the
 * panel over the thread, masked as its page); `onPayment` opens a payment to edit (Task 91);
 * `markOf` says which lines are still being saved (decision 0305).
 *
 * The page runs to the foot of the screen and `children` (the composer) is written at its
 * foot, on the ruling; the open expense's line is `selected` (decision 0330).
 */
export function ThreadLines({
	items,
	more,
	expenseLink,
	onPayment,
	label,
	userId,
	talk,
	markOf,
	selected,
	children,
}: {
	items: ReadonlyArray<ThreadItem>;
	more: boolean;
	expenseLink: (expenseId: string) => CardLink;
	onPayment?: ((paymentId: string) => void) | undefined;
	label: string;
	userId: string;
	talk: ThreadTalk;
	markOf?: ((item: ThreadItem) => RowMark | undefined) | undefined;
	/** The expense open beside or over the thread. */
	selected?: string | undefined;
	children?: ReactNode;
}) {
	return (
		<section aria-label={label} className="flex flex-1 flex-col" data-testid="kharcha-thread">
			<LedgerPage>
				{more ? (
					<LedgerLine>
						<SystemLine>{m.kharcha_thread_more()}</SystemLine>
					</LedgerLine>
				) : null}
				{items.map((item, index) => {
					const day = items[index - 1]?.day === item.day ? {} : { day: item.day };
					const mark = markOf?.(item);
					return (
						<LedgerLine
							key={`${item.type}:${item.id}`}
							{...day}
							selected={item.type === "expense" && item.expense.id === selected}
						>
							{item.type === "expense" ? (
								<>
									<ExpenseCard
										expense={item.expense}
										category={item.expense.category?.icon ?? null}
										{...(item.expense.category ? { categoryColor: item.expense.category.color } : {})}
										fixes={item.expense.fixes}
										link={expenseLink(item.expense.id)}
									/>
									{mark ? <WriteMark mark={mark} className="mt-1" /> : null}
								</>
							) : item.type === "payment" ? (
								<PaymentCard
									payment={item.payment}
									{...(onPayment ? { onOpen: () => onPayment(item.payment.id) } : {})}
								/>
							) : item.type === "comment" ? (
								<CommentLine
									comment={item.comment}
									userId={userId}
									thread={talk.thread}
									mentionable={talk.mentionable}
								/>
							) : (
								<SystemLine>{recentSentence(item.line)}</SystemLine>
							)}
						</LedgerLine>
					);
				})}
			</LedgerPage>
			<LedgerTail>
				{children ? <div className="relative z-20 px-3 pt-3 pb-3 sm:px-6 sm:pb-4">{children}</div> : null}
			</LedgerTail>
		</section>
	);
}
