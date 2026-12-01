import { Link } from "@tanstack/react-router";
import { DownloadIcon, FolderIcon, TagIcon, Trash2Icon, WalletIcon } from "lucide-react";
import { toast } from "sonner";
import { useCrudCollection, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { downloadCsv, toCsv } from "@/lib/csv";
import { isoDateInstant } from "@/lib/i18n/date-only";
import { formatDate, formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { Money } from "../../kit/components/money-badge";
import { exportKharcha } from "../../lib/export";
import { kharchaMutations } from "../../queries";
import type { BulkInput } from "../../schema";
import { usePlaces } from "../../threads/hooks/use-places";
import { changeSpend, dropSpend } from "../../threads/lib/places";
import type { BulkResult, CategoryChip, KharchaLists, SpendItem, SpendPage } from "../../types";
import { spendRows } from "../collection";
import { EXPORT_COLUMNS } from "../lib/csv";

/**
 * Spend's table view (Task 93): the page's rows in a DataTable, its Columns menu choosing
 * what shows (kept per browser), sorting by the header links, and the selection's bulk
 * actions: a category, a tag or the method for the caller's own part, the trash, and a CSV
 * of the rows chosen. Payments are listed but take no bulk action (they are skipped).
 */

const dayOf = (item: SpendItem) => (item.source === "expense" ? item.spentOn : item.paidOn);
const titleOf = (item: SpendItem) =>
	item.source === "expense" ? item.title || item.merchant || m.kharcha_untitled() : m.kharcha_spend_type_payment();

const COLUMNS: ReadonlyArray<DataTableColumn<SpendItem>> = [
	{
		id: "date",
		header: () => m.kharcha_field_date(),
		sort: "date",
		cell: (item) => (
			<span className="kh-figures whitespace-nowrap">
				{formatDate(isoDateInstant(dayOf(item)), { dateStyle: "medium" })}
			</span>
		),
	},
	{
		id: "title",
		header: () => m.kharcha_field_title(),
		cell: (item) =>
			item.source === "expense" ? (
				<Link
					from="/app/kharcha/spend"
					to="."
					search={(prev) => ({ ...prev, expense: item.id })}
					mask={{ to: "/app/kharcha/e/$expenseId", params: { expenseId: item.id }, unmaskOnReload: true }}
					className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
				>
					{titleOf(item)}
				</Link>
			) : (
				<span className="font-medium">{titleOf(item)}</span>
			),
	},
	{
		id: "merchant",
		header: () => m.kharcha_field_merchant(),
		hideable: true,
		cell: (item) => (item.source === "expense" ? item.merchant : ""),
	},
	{
		id: "category",
		header: () => m.kharcha_field_category(),
		hideable: true,
		cell: (item) =>
			item.source === "expense"
				? (item.category?.name ?? <span className="text-kh-muted">{m.kharcha_category_none()}</span>)
				: "",
	},
	{
		id: "people",
		header: () => m.kharcha_spend_column_people(),
		hideable: true,
		defaultHidden: true,
		cell: (item) =>
			item.people
				.filter((person) => !person.isMe)
				.map((person) => person.name)
				.join(", "),
	},
	{
		id: "receipts",
		header: () => m.kharcha_spend_column_receipts(),
		hideable: true,
		defaultHidden: true,
		cellClassName: "text-end",
		headClassName: "text-end",
		cell: (item) => (item.source === "expense" && item.receipts > 0 ? formatNumber(item.receipts) : ""),
	},
	{
		id: "total",
		header: () => m.kharcha_field_amount(),
		hideable: true,
		cellClassName: "text-end",
		headClassName: "text-end",
		cell: (item) => <Money amountMinor={item.amountMinor} currency={item.currency} />,
	},
	{
		id: "share",
		header: () => m.kharcha_spend_your_share_column(),
		sort: "amount",
		cellClassName: "text-end",
		headClassName: "text-end",
		cell: (item) =>
			item.source === "expense" ? (
				<Money
					amountMinor={item.myShareMinor}
					currency={item.currency}
					{...(item.kind === "refund" ? { tone: "owed" as const } : {})}
				/>
			) : (
				""
			),
	},
];

export default function SpendTable({
	userId,
	page,
	sort,
	lists,
}: {
	userId: string;
	page: SpendPage;
	sort: string;
	lists: KharchaLists | undefined;
}) {
	const places = usePlaces(userId);
	const rowMark = useRowMarks(useCrudCollection(spendRows(userId)));
	const invalidate = [kharchaKeys.user(userId)];
	/** How many changed and how many the server left (another's expense, a payment): only it knows. */
	const said = (result: BulkResult) =>
		void toast.success(
			result.skipped > 0
				? m.kharcha_bulk_done_skipped({ count: formatNumber(result.changed), skipped: formatNumber(result.skipped) })
				: m.kharcha_bulk_done({ count: formatNumber(result.changed) }),
		);
	// The rows change at once (decision 0328): a category shows on each expense of the caller's.
	const bulk = useCrudMutation(
		{ ...kharchaMutations.bulk(), onSuccess: said },
		{
			invalidate,
			optimistic: ({ ids, action }) => {
				if (action.kind !== "category") return;
				const found = lists?.categories.find((each) => each.id === action.categoryId);
				const chip: CategoryChip | null = found
					? { id: found.id, name: found.name, icon: found.icon, color: found.color }
					: null;
				changeSpend(places, ids, (item) => {
					if (item.source !== "expense") return;
					item.category = chip;
					const rest = item.fixes.filter((kind) => kind !== "uncategorized");
					item.fixes = chip || item.myShareMinor === 0 ? rest : [...rest, "uncategorized"];
				});
			},
		},
	);
	// To the trash: the rows leave at once, with Undo (in place of a confirm); sent when the window ends.
	const trash = useCrudMutation(
		{ ...kharchaMutations.bulk(), onSuccess: said },
		{
			invalidate,
			optimistic: ({ ids }) => dropSpend(places, ids),
			undo: ({ ids }) =>
				ids.length === 1 ? m.kharcha_expense_deleted() : m.crud_toast_bulk_deleted({ count: formatNumber(ids.length) }),
		},
	);
	// Bulk actions change expenses: a payment in the selection (`type:payment`) is left out, not shown gone.
	const expensesAmong = (ids: string[]) =>
		ids.filter((id) => page.items.some((item) => item.id === id && item.source === "expense"));
	const run = (ids: string[], action: BulkInput["action"], clear: () => void) => {
		clear();
		const chosen = expensesAmong(ids);
		if (chosen.length > 0) bulk.mutate({ ids: chosen, action });
	};
	const remove = (ids: string[], clear: () => void) => {
		clear();
		const chosen = expensesAmong(ids);
		if (chosen.length > 0) trash.mutate({ ids: chosen, action: { kind: "delete" } });
	};
	const exportRows = async (ids: string[]) => {
		try {
			downloadCsv("kharcha-spend.csv", toCsv(await exportKharcha({ q: "", ids }), EXPORT_COLUMNS()));
		} catch (error) {
			toast.error(errorMessage(error));
		}
	};
	const categories = (lists?.categories ?? []).filter((category) => !category.archived);
	const methods = (lists?.methods ?? []).filter((method) => !method.archived);
	const tags = lists?.tags ?? [];

	return (
		<DataTable
			tableId="kharcha-spend"
			rows={page.items}
			columns={COLUMNS}
			getRowId={(item) => item.id}
			getRowLabel={titleOf}
			sort={sort}
			rowMark={rowMark}
			data-testid="kharcha-spend-table"
			bulkActions={({ ids, clear }) => (
				<>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="outline" size="sm" data-testid="kharcha-bulk-category">
								<FolderIcon aria-hidden />
								{m.kharcha_bulk_categorize()}
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent>
							{categories.map((category) => (
								<DropdownMenuItem
									key={category.id}
									onSelect={() => run(ids, { kind: "category", categoryId: category.id }, clear)}
								>
									{category.name}
								</DropdownMenuItem>
							))}
							<DropdownMenuSeparator />
							<DropdownMenuItem onSelect={() => run(ids, { kind: "category", categoryId: null }, clear)}>
								{m.kharcha_category_none()}
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
					{tags.length > 0 ? (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="outline" size="sm">
									<TagIcon aria-hidden />
									{m.kharcha_bulk_tag()}
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent>
								{tags.map((tag) => (
									<DropdownMenuItem key={tag.id} onSelect={() => run(ids, { kind: "tags", tagIds: [tag.id] }, clear)}>
										{tag.name}
									</DropdownMenuItem>
								))}
							</DropdownMenuContent>
						</DropdownMenu>
					) : null}
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="outline" size="sm">
								<WalletIcon aria-hidden />
								{m.kharcha_bulk_method()}
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent>
							{methods.map((method) => (
								<DropdownMenuItem
									key={method.id}
									onSelect={() => run(ids, { kind: "method", methodId: method.id }, clear)}
								>
									{method.name}
								</DropdownMenuItem>
							))}
							<DropdownMenuSeparator />
							<DropdownMenuItem onSelect={() => run(ids, { kind: "method", methodId: null }, clear)}>
								{m.kharcha_spend_none_method()}
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
					<Button variant="outline" size="sm" onClick={() => void exportRows(ids)}>
						<DownloadIcon aria-hidden />
						{m.kharcha_bulk_export()}
					</Button>
					<Button variant="outline" size="sm" onClick={() => remove(ids, clear)} data-testid="kharcha-bulk-delete">
						<Trash2Icon aria-hidden />
						{m.kharcha_bulk_delete()}
					</Button>
				</>
			)}
		/>
	);
}
