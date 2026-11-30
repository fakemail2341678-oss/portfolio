import { CopyButton } from "@/components/data-display/copy-button";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";

/**
 * A block of code with a copy button, and the file it was taken from when there is one. The code
 * scrolls sideways inside its own box (focusable, so the keyboard can scroll it too).
 */
export function CodeCard({ code, source, className }: { code: string; source?: string; className?: string }) {
	return (
		<figure className={cn("relative min-w-0 overflow-hidden rounded-lg border bg-muted/40", className)}>
			{source ? (
				<figcaption className="flex items-center justify-between gap-2 border-b px-3 py-1 text-caption text-muted-foreground">
					<span className="truncate font-mono">{source}</span>
					<CopyButton value={code} label={m.learn_copy_code()} />
				</figcaption>
			) : (
				<CopyButton value={code} label={m.learn_copy_code()} className="absolute end-1 top-1" />
			)}
			<pre
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard (axe scrollable-region-focusable).
				tabIndex={0}
				className={cn("overflow-x-auto p-3 font-mono text-caption leading-relaxed", !source && "pe-10")}
			>
				<code>{code}</code>
			</pre>
		</figure>
	);
}
