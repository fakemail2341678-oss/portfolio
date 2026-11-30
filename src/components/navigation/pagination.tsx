import { type ReactNode, useId } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { SearchLink } from "./search-link";

const step =
	"inline-flex h-9 items-center rounded-md border px-3 text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50";

function Step({
	page,
	disabled,
	rel,
	children,
}: {
	page: number;
	disabled: boolean;
	/** "next" and "prev" for the neighbours only; First and Last are plain links. */
	rel?: "next" | "prev";
	children: ReactNode;
}) {
	// A disabled step is plain text, not a dead link (and keeps readable contrast).
	if (disabled) {
		return (
			<span aria-disabled="true" className={cn(step, "pointer-events-none text-muted-foreground")}>
				{children}
			</span>
		);
	}
	return (
		<SearchLink patch={{ page }} className={step} rel={rel}>
			{children}
		</SearchLink>
	);
}

/** What Pagination takes: the page, the page count, the total, the page-size picker and the layout. */
export type PaginationProps = {
	page: number;
	pageCount: number;
	/** Shows "{total} results". */
	total?: number;
	/** Shows a rows-per-page picker (needs JavaScript; the URL keeps working without it). */
	pageSize?: { value: number; options: ReadonlyArray<number>; onChange: (size: number) => void };
	/** "split" puts the summary left and the controls right (admin); "center" for public lists. */
	layout?: "split" | "center";
	/** Hide entirely when everything fits on one page (public lists). */
	hideWhenSingle?: boolean;
	className?: string;
};

/**
 * First / Previous / "Page x of y" / Next / Last for any URL-paginated list. The steps
 * are links that change only `?page=`, so pagination is server-rendered, shareable
 * and works without JavaScript. First and Last show from three pages on, and from
 * the `sm` width (decision 0310); a step that leads nowhere is plain text.
 */
export function Pagination({
	page,
	pageCount,
	total,
	pageSize,
	layout = "split",
	hideWhenSingle = false,
	className,
}: PaginationProps) {
	const sizeId = useId();
	if (hideWhenSingle && pageCount <= 1) return null;
	const last = Math.max(1, pageCount);
	const ends = last > 2;
	return (
		<nav
			aria-label={m.pagination_label()}
			className={cn(
				"flex flex-wrap items-center gap-3 text-sm",
				layout === "center" ? "justify-center" : "justify-between",
				className,
			)}
		>
			{total !== undefined ? (
				<span className="text-muted-foreground">{m.pagination_total({ count: formatNumber(total) })}</span>
			) : null}
			<div className="flex flex-wrap items-center gap-3">
				{pageSize ? (
					<div className="flex items-center gap-2">
						<Label htmlFor={sizeId} className="font-normal text-muted-foreground">
							{m.pagination_page_size()}
						</Label>
						<Select value={String(pageSize.value)} onValueChange={(value) => pageSize.onChange(Number(value))}>
							<SelectTrigger id={sizeId} className="w-20">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{pageSize.options.map((size) => (
									<SelectItem key={size} value={String(size)}>
										{formatNumber(size)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
				) : null}
				{ends ? (
					<span className="contents max-sm:hidden">
						<Step page={1} disabled={page <= 1}>
							{m.pagination_first()}
						</Step>
					</span>
				) : null}
				<Step page={page - 1} disabled={page <= 1} rel="prev">
					{m.pagination_previous()}
				</Step>
				<span>{m.pagination_status({ page: formatNumber(page), total: formatNumber(last) })}</span>
				<Step page={page + 1} disabled={page >= last} rel="next">
					{m.pagination_next()}
				</Step>
				{ends ? (
					<span className="contents max-sm:hidden">
						<Step page={last} disabled={page >= last}>
							{m.pagination_last()}
						</Step>
					</span>
				) : null}
			</div>
		</nav>
	);
}
