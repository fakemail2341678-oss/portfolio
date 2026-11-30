import { CircleAlertIcon, LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RowMark } from "@/lib/crud/write-marks";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";

/**
 * A row's write state, beside its name in a list (decision 0304): "Saving…" while the
 * server hasn't answered (retries included), "Not saved" with Retry and Discard after the
 * last try. DataTable renders it from the row's mark; nothing shows for a row with no write out
 * (`mark` undefined, as `useRowMarks` gives it).
 */
export function WriteMark({ mark, className }: { mark: RowMark | undefined; className?: string }) {
	if (!mark) return null;
	if (mark.state === "saving") {
		return (
			<span
				className={cn("inline-flex items-center gap-1 text-muted-foreground text-xs", className)}
				data-testid="write-mark"
				data-state="saving"
			>
				<LoaderCircleIcon className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
				{m.crud_saving()}
			</span>
		);
	}
	return (
		<span
			className={cn("inline-flex flex-wrap items-center gap-1 text-destructive text-xs", className)}
			data-testid="write-mark"
			data-state="failed"
		>
			<CircleAlertIcon className="size-3.5" aria-hidden />
			{m.crud_write_failed()}
			{mark.retry ? (
				<Button type="button" variant="outline" size="xs" onClick={mark.retry}>
					{m.crud_write_retry()}
				</Button>
			) : null}
			{mark.discard ? (
				<Button type="button" variant="ghost" size="xs" onClick={mark.discard}>
					{m.crud_write_discard()}
				</Button>
			) : null}
		</span>
	);
}

/**
 * A value only the server knows (a time it sets, a total, a generated key), in a row this
 * tab is still creating: a muted dash, read as "known once saved". DataTable shows it in a
 * column marked `serverOnly`.
 */
export function PendingValue() {
	return (
		<span className="text-muted-foreground" data-testid="pending-value">
			<span aria-hidden>…</span>
			<span className="sr-only">{m.crud_write_pending()}</span>
		</span>
	);
}
