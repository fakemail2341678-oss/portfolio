import { useQuery } from "@tanstack/react-query";
import { XIcon } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef } from "react";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { m } from "@/paraglide/messages";
import { kharchaExpenseQueryOptions } from "../../queries";
import type { ExpenseDetail } from "../../types";
import { ExpensePanel } from "./expense-panel";

const titleOf = (expense: ExpenseDetail | undefined) =>
	expense ? expense.title || expense.merchant || m.kharcha_untitled() : m.kharcha_expense_loading();

/**
 * The expense over a list (PLAN 14.5 "UX": the expense in a right-hand panel): `?expense=`
 * on Spend or a thread, a masked route, so the address bar, a reload, a new tab and no
 * JavaScript give its page, /e/$expenseId. Loaded when it opens, with placeholder lines
 * meanwhile; on a phone it takes the whole screen. Closing goes back to the list.
 *
 * `place="column"` (decision 0330, 0291's comp): beside a thread on a wide screen, the
 * expense is a third column instead of a sheet over a dimmed page, so the thread stays in
 * reach. The focus moves to its title when it opens, and Escape or Close gives it back.
 */
export default function ExpenseSheet({
	userId,
	expenseId,
	onClose,
	place = "sheet",
}: {
	userId: string;
	expenseId: string;
	onClose: () => void;
	place?: "sheet" | "column";
}) {
	// useQuery: the sheet opens over Spend from a line (a masked link: a reload is /e/$expenseId, server-rendered); it shows its skeleton until the expense arrives.
	const { data: expense, error } = useQuery(kharchaExpenseQueryOptions(userId, expenseId));
	const body = expense ? (
		<ExpensePanel expense={expense} userId={userId} />
	) : error ? (
		<div className="flex flex-col items-start gap-3">
			<p className="text-destructive text-sm" role="alert">
				{errorMessage(error)}
			</p>
			<Button variant="outline" onClick={onClose}>
				{m.dialog_close()}
			</Button>
		</div>
	) : (
		<output className="flex flex-col gap-4" aria-busy="true">
			<span className="sr-only">{m.kharcha_expense_loading()}</span>
			{Array.from({ length: 5 }, (_, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows have no identity.
				<span key={index} className="block h-9 w-full animate-pulse rounded-md bg-kh-ground" />
			))}
		</output>
	);
	if (place === "column")
		return (
			<ExpenseColumn title={titleOf(expense)} expenseId={expenseId} onClose={onClose}>
				{body}
			</ExpenseColumn>
		);
	return (
		<Sheet open onOpenChange={(open) => !open && onClose()}>
			<SheetContent className="w-full overflow-y-auto bg-kh-page sm:max-w-lg" data-testid="kharcha-expense-sheet">
				<SheetHeader className="pe-10">
					<SheetTitle className="kh-display text-kh-head wrap-anywhere">{titleOf(expense)}</SheetTitle>
					<SheetDescription>{m.kharcha_expense_sheet_description()}</SheetDescription>
				</SheetHeader>
				<div className="px-4 pb-6">{body}</div>
			</SheetContent>
		</Sheet>
	);
}

/** The expense as the thread's third column: a labelled region beside the page, scrolled on its own. */
function ExpenseColumn({
	title,
	expenseId,
	onClose,
	children,
}: {
	title: string;
	expenseId: string;
	onClose: () => void;
	children: React.ReactNode;
}) {
	const heading = useRef<HTMLHeadingElement>(null);
	const column = useRef<HTMLElement>(null);
	// Where the focus was (the line that opened the expense shown now), to give it back on closing.
	const opener = useRef<HTMLElement | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: each expense opened takes the focus, the column staying mounted between them.
	useEffect(() => {
		const active = document.activeElement;
		// Another line opened another expense: that line takes the focus back; a link inside the column doesn't.
		if (active instanceof HTMLElement && active !== document.body && !column.current?.contains(active)) {
			opener.current = active;
		}
		heading.current?.focus();
	}, [expenseId]);
	const close = () => {
		const back = opener.current;
		onClose();
		if (back?.isConnected) back.focus();
	};
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || event.defaultPrevented) return;
		event.preventDefault();
		close();
	};
	return (
		<section
			ref={column}
			aria-labelledby="kharcha-expense-column-title"
			// keys: Escape inside the column closes it, as it closes the sheet the column stands for.
			onKeyDown={onKeyDown}
			className="w-95 shrink-0 border-kh-hair border-s bg-kh-page print:hidden"
			data-testid="kharcha-expense-column"
		>
			<div className="sticky top-0 flex max-h-dvh flex-col">
				<div className="flex h-14 shrink-0 items-center justify-between gap-2 border-kh-hair border-b ps-6 pe-3">
					<p className="text-kh-muted text-sm">{m.kharcha_expense_column()}</p>
					<Button variant="ghost" size="icon" onClick={close} data-testid="kharcha-expense-column-close">
						<XIcon aria-hidden />
						<span className="sr-only">{m.dialog_close()}</span>
					</Button>
				</div>
				<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pt-5 pb-8">
					<h2
						id="kharcha-expense-column-title"
						ref={heading}
						tabIndex={-1}
						className="kh-display text-kh-title wrap-anywhere outline-none"
					>
						{title}
					</h2>
					{children}
				</div>
			</div>
		</section>
	);
}
