import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { SearchLink } from "@/components/navigation/search-link";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { DataTableColumn } from "./data-table";

const SORT_ICONS = { asc: ArrowUpIcon, desc: ArrowDownIcon, none: ArrowUpDownIcon } as const;
const ARIA_SORT = { asc: "ascending", desc: "descending", none: "none" } as const;

/** A column's header: its label, or a link that sorts by it when the column has `sort`. */
export function HeaderCell<Row>({
	column,
	state,
	className,
}: {
	column: DataTableColumn<Row>;
	state: "asc" | "desc" | "none";
	className?: string | undefined;
}) {
	const label = column.header();
	const headClassName = cn(column.headClassName, className);
	if (column.srOnlyHeader) {
		return (
			<TableHead className={headClassName}>
				<span className="sr-only">{label}</span>
			</TableHead>
		);
	}
	if (!column.sort) return <TableHead className={headClassName}>{label}</TableHead>;
	const Icon = SORT_ICONS[state];
	// Ascending first, then descending.
	const next = state === "asc" ? `-${column.sort}` : column.sort;
	return (
		<TableHead aria-sort={ARIA_SORT[state]} className={headClassName}>
			<SearchLink
				patch={{ sort: next, page: 1 }}
				className="inline-flex items-center gap-1 rounded-sm font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
			>
				{label}
				<Icon className="size-3.5 opacity-60" aria-hidden />
			</SearchLink>
		</TableHead>
	);
}
