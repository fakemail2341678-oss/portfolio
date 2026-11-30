import { lazy, type ReactNode, Suspense } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useKharchaUserId } from "../../shell/hooks/use-kharcha-actions";
import { ThreadsSidebar } from "./threads-sidebar";

const ExpenseSheet = lazy(() => import("../../expenses/components/expense-sheet"));

/** Wide enough for the list, the page and the expense side by side (the comp's 1280). */
const THREE_COLUMNS = "(min-width: 80rem)";

/**
 * A thread's frame (decision 0330, 0291's comp of the desktop thread): from `lg` the list of
 * pages beside the page, so another friend or group is one click away; the page (`children`,
 * the thread's `<main>`); and the open expense (`?expense=`) as a third column from 1280 px,
 * or as the sheet over the page below that. The expense opens on a click, after hydration,
 * so choosing its place by the screen's width never changes the first paint (`useMediaQuery`).
 */
export function ThreadFrame({
	current,
	expense,
	onCloseExpense,
	children,
}: {
	/** The thread's key (`threadKey`): its row in the list is marked as the current page. */
	current: string;
	expense: string | undefined;
	onCloseExpense: () => void;
	children: ReactNode;
}) {
	const userId = useKharchaUserId();
	const wide = useMediaQuery(THREE_COLUMNS);
	return (
		<div className="flex min-w-0 flex-1">
			<ThreadsSidebar current={current} />
			{children}
			{expense ? (
				<Suspense fallback={null}>
					<ExpenseSheet
						userId={userId}
						expenseId={expense}
						onClose={onCloseExpense}
						place={wide ? "column" : "sheet"}
					/>
				</Suspense>
			) : null}
		</div>
	);
}
